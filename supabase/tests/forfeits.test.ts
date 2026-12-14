import { execSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { admin, callApi, makeCouple, makeUser } from './helpers';

const DB_URL = process.env.SUPABASE_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
function sql(q: string) {
  execSync(`psql "${DB_URL}" -v ON_ERROR_STOP=1`, { input: q, stdio: ['pipe', 'pipe', 'pipe'] });
}

async function firstPreset(coupleId: string) {
  const { data } = await admin.from('forfeit_items').select('id, title').eq('couple_id', coupleId).limit(1).single();
  return data!;
}

async function activeIds(client: { from: (t: string) => any }) {
  const { data, error } = await client.from('active_forfeits').select('id, title, couple_id');
  expect(error).toBeNull();
  return (data as { id: string }[]).map((r) => r.id);
}

describe('forfeit menu', () => {
  it('item becomes active only after both approve', async () => {
    const { a, b, coupleId } = await makeCouple();
    const item = await firstPreset(coupleId);
    const r1 = await callApi(a.client, 'approveForfeit', { itemId: item.id });
    expect(r1.status).toBe(200);
    expect(r1.body.data).toEqual({ active: false });
    expect(await activeIds(a.client)).not.toContain(item.id);
    const r2 = await callApi(b.client, 'approveForfeit', { itemId: item.id });
    expect(r2.body.data).toEqual({ active: true });
    expect(await activeIds(a.client)).toEqual([item.id]);
    expect(await activeIds(b.client)).toEqual([item.id]);
  });

  it('approve twice is idempotent', async () => {
    const { a, coupleId } = await makeCouple();
    const item = await firstPreset(coupleId);
    await callApi(a.client, 'approveForfeit', { itemId: item.id });
    const again = await callApi(a.client, 'approveForfeit', { itemId: item.id });
    expect(again.status).toBe(200);
    expect(again.body.data).toEqual({ active: false });
    const { data } = await admin.from('forfeit_items').select('approved_by').eq('id', item.id).single();
    expect(data!.approved_by).toEqual([a.id]);
  });

  it('concurrent approvals by both partners keep both', async () => {
    const { a, b, coupleId } = await makeCouple();
    const item = await firstPreset(coupleId);
    await Promise.all([
      callApi(a.client, 'approveForfeit', { itemId: item.id }),
      callApi(b.client, 'approveForfeit', { itemId: item.id }),
    ]);
    const { data } = await admin.from('forfeit_items').select('approved_by').eq('id', item.id).single();
    expect([...data!.approved_by].sort()).toEqual([a.id, b.id].sort());
  });

  it('free couple cannot propose custom → 402 premium_required', async () => {
    const { a } = await makeCouple();
    const res = await callApi(a.client, 'proposeForfeit', { title: 'Sing me a song' });
    expect(res.status).toBe(402);
    expect(res.body.code).toBe('premium_required');
  });

  it('premium proposal is created and auto-approved by the creator', async () => {
    const { a, b, coupleId } = await makeCouple({ premium: true });
    const res = await callApi(a.client, 'proposeForfeit', { title: '  Sing me a song  ' });
    expect(res.status).toBe(200);
    const { data } = await admin.from('forfeit_items').select('*').eq('id', res.body.data.itemId).single();
    expect(data).toMatchObject({ couple_id: coupleId, title: 'Sing me a song', is_preset: false, created_by: a.id, approved_by: [a.id] });
    expect((await callApi(b.client, 'approveForfeit', { itemId: data!.id })).body.data).toEqual({ active: true });
  });

  it("premium proposal 'Pay me $20' → 400 invalid_input", async () => {
    const { a } = await makeCouple({ premium: true });
    for (const title of ['Pay me $20', 'Winner gets cash', 'x'.repeat(41), '   ']) {
      const res = await callApi(a.client, 'proposeForfeit', { title });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('invalid_input');
    }
  });

  it('veto removes from active_forfeits and clears it from a draft commitment', async () => {
    const { a, b, coupleId } = await makeCouple();
    const item = await firstPreset(coupleId);
    await callApi(a.client, 'approveForfeit', { itemId: item.id });
    await callApi(b.client, 'approveForfeit', { itemId: item.id });
    expect(await activeIds(a.client)).toContain(item.id);

    const { data: season } = await admin.from('seasons')
      .insert({ couple_id: coupleId, dream_title: 'Lisbon', first_week_start: '2026-12-14' }).select().single();
    const mkPact = async (status: string, weekStart: string, opens: string, fin: string) => {
      const { data, error } = await admin.from('pacts').insert({
        couple_id: coupleId, season_id: season!.id, week_start: weekStart, status,
        settle_opens_at: opens, finalize_at: fin, signed_by: [a.id, b.id],
      }).select().single();
      expect(error).toBeNull();
      await admin.from('habits').insert({ pact_id: data!.id, user_id: a.id, title: 'Run', target_per_week: 3, position: 0 });
      await admin.from('commitments').insert([
        { pact_id: data!.id, user_id: a.id, forfeit_item_id: item.id },
        { pact_id: data!.id, user_id: b.id, forfeit_item_id: item.id },
      ]);
      return data!.id as string;
    };
    const draft = await mkPact('draft', '2026-12-21', '2026-12-27T18:00:00Z', '2026-12-28T12:00:00Z');
    const live = await mkPact('active', '2026-12-14', '2026-12-20T18:00:00Z', '2026-12-21T12:00:00Z');

    const res = await callApi(b.client, 'vetoForfeit', { itemId: item.id });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({});
    expect(await activeIds(a.client)).not.toContain(item.id);
    expect(await activeIds(b.client)).not.toContain(item.id);
    expect(res.status).toBe(200);

    const { data: dc } = await admin.from('commitments').select('forfeit_item_id').eq('pact_id', draft);
    expect(dc!.map((c) => c.forfeit_item_id)).toEqual([null, null]);
    const { data: dp } = await admin.from('pacts').select('signed_by').eq('id', draft).single();
    expect(dp!.signed_by).toEqual([]);
    const { data: lc } = await admin.from('commitments').select('forfeit_item_id').eq('pact_id', live);
    expect(lc!.map((c) => c.forfeit_item_id)).toEqual([item.id, item.id]);
    const { data: lp } = await admin.from('pacts').select('signed_by').eq('id', live).single();
    expect(lp!.signed_by).toHaveLength(2);

    // A vetoed item never becomes active again.
    const again = await callApi(a.client, 'approveForfeit', { itemId: item.id });
    expect(again.body.data).toEqual({ active: false });
    expect(await activeIds(a.client)).not.toContain(item.id);
  });

  it("cannot approve or veto another couple's item → 404 not_found", async () => {
    const { a } = await makeCouple();
    const other = await makeCouple();
    const item = await firstPreset(other.coupleId);
    for (const action of ['approveForfeit', 'vetoForfeit']) {
      const res = await callApi(a.client, action, { itemId: item.id });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('not_found');
    }
    const missing = await callApi(a.client, 'approveForfeit', { itemId: '00000000-0000-0000-0000-000000000000' });
    expect(missing.status).toBe(404);
    const bad = await callApi(a.client, 'approveForfeit', { itemId: 'nope' });
    expect(bad.status).toBe(400);
  });

  it('solo user → 403 not_in_couple', async () => {
    const u = await makeUser();
    expect((await callApi(u.client, 'approveForfeit', { itemId: '00000000-0000-0000-0000-000000000000' })).body.code).toBe('not_in_couple');
  });
});

describe('carried-over fixes (R11)', () => {
  it('createCouple: a failed preset seed leaves no couple and no member', async () => {
    sql(`create or replace function pact_test_fail_seed() returns trigger language plpgsql as $f$ begin if (select timezone from couples where id = new.couple_id) = 'Pacific/Kiritimati' then raise exception 'seed boom'; end if; return new; end $f$`);
    sql('create trigger pact_test_fail_seed before insert on forfeit_items for each row execute function pact_test_fail_seed()');
    try {
      const u = await makeUser();
      const res = await callApi(u.client, 'createCouple', { timezone: 'Pacific/Kiritimati', displayName: 'X' });
      expect(res.status).toBe(500);
      expect(res.body.code).toBe('internal');
      const { count: members } = await admin.from('members').select('*', { count: 'exact', head: true }).eq('user_id', u.id);
      expect(members).toBe(0);
      const { count: couples } = await admin.from('couples').select('*', { count: 'exact', head: true }).eq('timezone', 'Pacific/Kiritimati');
      expect(couples).toBe(0);
    } finally {
      sql('drop trigger if exists pact_test_fail_seed on forfeit_items');
      sql('drop function if exists pact_test_fail_seed()');
    }
    // The user can still create a couple afterwards.
  });

  it('createCouple seeds presets before the member joins', async () => {
    const u = await makeUser();
    const res = await callApi(u.client, 'createCouple', { timezone: 'Europe/London', displayName: 'X' });
    expect(res.status).toBe(200);
    const { count } = await admin.from('forfeit_items').select('*', { count: 'exact', head: true }).eq('couple_id', res.body.data.coupleId);
    expect(count).toBe(30);
  });

  it('acceptInvite: a solo user who also created a couple can join; their empty couple is deleted', async () => {
    const owner = await makeUser();
    const created = await callApi(owner.client, 'createCouple', { timezone: 'Europe/London', displayName: 'Own' });
    const inv = await callApi(owner.client, 'createInvite');
    const joiner = await makeUser();
    const solo = await callApi(joiner.client, 'createCouple', { timezone: 'Europe/London', displayName: 'Jo' });
    expect(solo.status).toBe(200);
    const soloId = solo.body.data.coupleId as string;

    const res = await callApi(joiner.client, 'acceptInvite', { code: inv.body.data.code, displayName: 'Jo' });
    expect(res.status).toBe(200);
    expect(res.body.data.coupleId).toBe(created.body.data.coupleId);
    const { data: gone } = await admin.from('couples').select('id').eq('id', soloId);
    expect(gone).toEqual([]);
    const { data: m } = await admin.from('members').select('couple_id').eq('user_id', joiner.id).single();
    expect(m!.couple_id).toBe(created.body.data.coupleId);
  });

  it('acceptInvite: a member of a couple with a partner still gets 409 already_in_couple', async () => {
    const owner = await makeUser();
    await callApi(owner.client, 'createCouple', { timezone: 'Europe/London', displayName: 'Own' });
    const inv = await callApi(owner.client, 'createInvite');
    const { a } = await makeCouple();
    const res = await callApi(a.client, 'acceptInvite', { code: inv.body.data.code, displayName: 'A' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('already_in_couple');
    const { data } = await admin.from('members').select('couple_id').eq('user_id', a.id);
    expect(data).toHaveLength(1);
  });

  it('acceptInvite: a failed join does not delete the solo couple', async () => {
    const owner = await makeUser();
    await callApi(owner.client, 'createCouple', { timezone: 'Europe/London', displayName: 'Own' });
    const inv = await callApi(owner.client, 'createInvite');
    await admin.from('invites').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('code', inv.body.data.code);
    const joiner = await makeUser();
    await callApi(joiner.client, 'createCouple', { timezone: 'Europe/London', displayName: 'Jo' });
    const res = await callApi(joiner.client, 'acceptInvite', { code: inv.body.data.code, displayName: 'Jo' });
    expect(res.body.code).toBe('invite_expired');
    const { data } = await admin.from('members').select('couple_id').eq('user_id', joiner.id);
    expect(data).toHaveLength(1);
  });

  it('errors.ts declares the internal code', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('../functions/api/errors.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/\|\s*'internal'/);
  });
});
