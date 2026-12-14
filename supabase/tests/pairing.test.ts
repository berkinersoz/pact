import { describe, expect, it } from 'vitest';
import { admin, callApi, env, makeCouple, makeUser, type TestUser } from './helpers';

async function soloCouple(opts: { timezone?: string; schedule?: object } = {}) {
  const a = await makeUser();
  const res = await callApi(a.client, 'createCouple', {
    timezone: opts.timezone ?? 'Europe/London',
    displayName: 'Alex',
    ...(opts.schedule ? { schedule: opts.schedule } : {}),
  });
  expect(res.status).toBe(200);
  return { a, coupleId: res.body.data.coupleId as string };
}

async function invite(u: TestUser) {
  const res = await callApi(u.client, 'createInvite');
  expect(res.status).toBe(200);
  return res.body.data as { code: string; url: string; expiresAt: string };
}

describe('pairing', () => {
  it('create couple then invite then accept pairs two users', async () => {
    const { a, coupleId } = await soloCouple();
    const inv = await invite(a);
    expect(inv.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    expect(inv.url).toBe(`https://pact.app/i/${inv.code}`);
    const days = (Date.parse(inv.expiresAt) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThan(7.1);
    // Re-calling returns the same unexpired unused code.
    expect((await invite(a)).code).toBe(inv.code);

    const b = await makeUser();
    const res = await callApi(b.client, 'acceptInvite', { code: inv.code, displayName: 'Bo' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, data: { coupleId } });

    const { data: members } = await a.client.from('members').select('user_id, display_name');
    expect(members).toHaveLength(2);
    expect(members!.map((m) => m.user_id).sort()).toEqual([a.id, b.id].sort());
    const { data: bView } = await b.client.from('members').select('user_id');
    expect(bView).toHaveLength(2);
    const { data: used } = await admin.from('invites').select('used_at').eq('code', inv.code).single();
    expect(used!.used_at).not.toBeNull();
  });

  it('seeds 30 preset forfeits, none approved', async () => {
    const { coupleId } = await soloCouple();
    const { data } = await admin.from('forfeit_items').select('is_preset, approved_by').eq('couple_id', coupleId);
    expect(data).toHaveLength(30);
    expect(data!.every((f) => f.is_preset && f.approved_by.length === 0)).toBe(true);
  });

  it('accept is case-insensitive', async () => {
    const { a, coupleId } = await soloCouple();
    const inv = await invite(a);
    const b = await makeUser();
    const res = await callApi(b.client, 'acceptInvite', { code: inv.code.toLowerCase(), displayName: 'Bo' });
    expect(res.status).toBe(200);
    expect(res.body.data.coupleId).toBe(coupleId);
  });

  it('unknown code → 404 not_found', async () => {
    const b = await makeUser();
    const res = await callApi(b.client, 'acceptInvite', { code: 'ZZZZZZZZ', displayName: 'Bo' });
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('not_found');
  });

  it('expired invite → 410 invite_expired', async () => {
    const { a } = await soloCouple();
    const inv = await invite(a);
    await admin.from('invites').update({ expires_at: new Date(Date.now() - 60_000).toISOString() }).eq('code', inv.code);
    const b = await makeUser();
    const res = await callApi(b.client, 'acceptInvite', { code: inv.code, displayName: 'Bo' });
    expect(res.status).toBe(410);
    expect(res.body.code).toBe('invite_expired');
    // An expired code is not handed out again.
    expect((await invite(a)).code).not.toBe(inv.code);
  });

  it('used invite → 410 invite_used', async () => {
    const { a } = await soloCouple();
    const inv = await invite(a);
    const b = await makeUser();
    expect((await callApi(b.client, 'acceptInvite', { code: inv.code, displayName: 'Bo' })).status).toBe(200);
    const c = await makeUser();
    const res = await callApi(c.client, 'acceptInvite', { code: inv.code, displayName: 'Cy' });
    expect(res.status).toBe(410);
    expect(res.body.code).toBe('invite_used');
  });

  it('own invite → 409 own_invite', async () => {
    const { a } = await soloCouple();
    const inv = await invite(a);
    const res = await callApi(a.client, 'acceptInvite', { code: inv.code, displayName: 'Alex' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('own_invite');
  });

  it('user already in another couple cannot accept → 409 already_in_couple', async () => {
    const { a } = await soloCouple();
    const inv = await invite(a);
    const { a: other } = await makeCouple();
    const res = await callApi(other.client, 'acceptInvite', { code: inv.code, displayName: 'Ox' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('already_in_couple');
  });

  it('third user cannot join a full couple', async () => {
    const { a, b, coupleId } = await makeCouple();
    const res = await callApi(a.client, 'createInvite');
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('couple_full');
    expect((await callApi(b.client, 'createInvite')).body.code).toBe('couple_full');
    // Even a stray unused invite cannot add a third member.
    await admin.from('invites').insert({
      code: 'QQQQ2345', couple_id: coupleId, created_by: a.id,
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    const c = await makeUser();
    const acc = await callApi(c.client, 'acceptInvite', { code: 'QQQQ2345', displayName: 'Cy' });
    expect(acc.status).toBe(409);
    expect(acc.body.code).toBe('couple_full');
    await admin.from('invites').delete().eq('code', 'QQQQ2345');
  });

  it('two users accepting the same code at once: exactly one joins', async () => {
    const { a, coupleId } = await soloCouple();
    const inv = await invite(a);
    const [b, c] = await Promise.all([makeUser(), makeUser()]);
    const results = await Promise.all([
      callApi(b.client, 'acceptInvite', { code: inv.code, displayName: 'Bo' }),
      callApi(c.client, 'acceptInvite', { code: inv.code, displayName: 'Cy' }),
    ]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses[0]).toBe(200);
    expect([409, 410]).toContain(statuses[1]);
    const loser = results.find((r) => r.status !== 200)!;
    expect(['couple_full', 'invite_used']).toContain(loser.body.code);
    const { count } = await admin.from('members').select('*', { count: 'exact', head: true }).eq('couple_id', coupleId);
    expect(count).toBe(2);
  });

  it('database refuses a third member even for the service role', async () => {
    const { coupleId } = await makeCouple();
    const c = await makeUser();
    const { error } = await admin.from('members').insert({ user_id: c.id, couple_id: coupleId, display_name: 'Cy' });
    expect(error).not.toBeNull();
    expect(error!.message).toMatch(/couple_full/);
  });

  it('anon cannot call is_member or my_couple_id', async () => {
    const headers = { apikey: env.anon, authorization: `Bearer ${env.anon}`, 'content-type': 'application/json' };
    const r1 = await fetch(`${env.url}/rest/v1/rpc/my_couple_id`, { method: 'POST', headers, body: '{}' });
    expect(r1.status).toBeGreaterThanOrEqual(400);
    const r2 = await fetch(`${env.url}/rest/v1/rpc/is_member`, {
      method: 'POST', headers, body: JSON.stringify({ c: '00000000-0000-0000-0000-000000000000' }),
    });
    expect(r2.status).toBeGreaterThanOrEqual(400);
  });

  it('user already in a couple cannot create another → 409 already_in_couple', async () => {
    const { a } = await soloCouple();
    const res = await callApi(a.client, 'createCouple', { timezone: 'Europe/London', displayName: 'Alex' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('already_in_couple');
  });

  it("bad timezone 'Mars/Base' → 400 invalid_input", async () => {
    const a = await makeUser();
    const res = await callApi(a.client, 'createCouple', { timezone: 'Mars/Base', displayName: 'Alex' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('invalid_input');
    expect(res.body.ok).toBe(false);
  });

  it('displayName must be 1..30 chars → 400 invalid_input', async () => {
    const a = await makeUser();
    for (const displayName of ['', 'x'.repeat(31)]) {
      const res = await callApi(a.client, 'createCouple', { timezone: 'Europe/London', displayName });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('invalid_input');
    }
  });

  it('unknown action → 400 invalid_input', async () => {
    const a = await makeUser();
    const res = await callApi(a.client, 'launchRocket');
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('invalid_input');
  });

  it('no JWT → 401 unauthenticated', async () => {
    const res = await fetch(`${env.url}/functions/v1/api`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', apikey: env.anon },
      body: JSON.stringify({ action: 'createCouple', timezone: 'Europe/London', displayName: 'X' }),
    });
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe('unauthenticated');
  });

  it('invite without a couple → 403 not_in_couple', async () => {
    const a = await makeUser();
    const res = await callApi(a.client, 'createInvite');
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('not_in_couple');
  });
});

describe('settle schedule', () => {
  it('couple defaults to Sunday 18:00', async () => {
    const { coupleId } = await soloCouple();
    const { data } = await admin.from('couples').select('settle_weekday, settle_time').eq('id', coupleId).single();
    expect(data!.settle_weekday).toBe(0);
    expect(data!.settle_time.slice(0, 5)).toBe('18:00');
  });

  it('createCouple accepts a schedule', async () => {
    const { coupleId } = await soloCouple({ schedule: { weekday: 3, time: '07:45' } });
    const { data } = await admin.from('couples').select('settle_weekday, settle_time').eq('id', coupleId).single();
    expect(data!.settle_weekday).toBe(3);
    expect(data!.settle_time.slice(0, 5)).toBe('07:45');
  });

  it('setSettleSchedule to Friday 20:30 is stored', async () => {
    const { a, b, coupleId } = await makeCouple();
    const res = await callApi(b.client, 'setSettleSchedule', { weekday: 5, time: '20:30' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ schedule: { weekday: 5, time: '20:30' } });
    const { data } = await a.client.from('couples').select('settle_weekday, settle_time').eq('id', coupleId).single();
    expect(data!.settle_weekday).toBe(5);
    expect(data!.settle_time.slice(0, 5)).toBe('20:30');
  });

  it("time '20:10' → 400 invalid_input", async () => {
    const { a } = await makeCouple();
    const res = await callApi(a.client, 'setSettleSchedule', { weekday: 5, time: '20:10' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('invalid_input');
  });

  it("changing the schedule leaves an existing pact's settle_opens_at unchanged", async () => {
    const { a, coupleId } = await makeCouple();
    const { data: season } = await admin.from('seasons')
      .insert({ couple_id: coupleId, dream_title: 'Lisbon', first_week_start: '2026-12-14' }).select().single();
    const opens = '2026-12-20T18:00:00+00:00';
    const { data: pact, error } = await admin.from('pacts').insert({
      couple_id: coupleId, season_id: season!.id, week_start: '2026-12-14', status: 'active',
      settle_opens_at: opens, finalize_at: '2026-12-21T12:00:00+00:00',
    }).select().single();
    expect(error).toBeNull();
    const res = await callApi(a.client, 'setSettleSchedule', { weekday: 2, time: '09:15' });
    expect(res.status).toBe(200);
    const { data: after } = await admin.from('pacts').select('settle_opens_at, finalize_at').eq('id', pact!.id).single();
    expect(Date.parse(after!.settle_opens_at)).toBe(Date.parse(opens));
    expect(Date.parse(after!.finalize_at)).toBe(Date.parse('2026-12-21T12:00:00Z'));
  });

  it('solo user cannot set a schedule → 403 not_in_couple', async () => {
    const a = await makeUser();
    const res = await callApi(a.client, 'setSettleSchedule', { weekday: 5, time: '20:30' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('not_in_couple');
  });
});

describe('makeCouple', () => {
  it('premium and timezone options', async () => {
    const { a, b, coupleId } = await makeCouple({ premium: true, timezone: 'America/New_York' });
    const { data } = await admin.from('couples').select('timezone, is_premium').eq('id', coupleId).single();
    expect(data).toEqual({ timezone: 'America/New_York', is_premium: true });
    expect(a.id).not.toBe(b.id);
  });
});
