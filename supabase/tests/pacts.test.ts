import { describe, expect, it } from 'vitest';
import { admin, callApi, makeCouple, makeUser, type TestUser } from './helpers';

// Default couple: Europe/London, settle Sunday 18:00, so a pact week is Mon..Sun.
const SUN = new Date('2027-01-03T12:00:00Z'); // Sunday: next pact week starts Mon 2027-01-04
const THU = new Date('2027-01-07T12:00:00Z');
const WEEK = '2027-01-04';

async function setup(opts: { premium?: boolean } = {}) {
  const c = await makeCouple(opts);
  const { data: items } = await admin.from('forfeit_items').select('id').eq('couple_id', c.coupleId).order('title').limit(3);
  const ids = items!.map((i) => i.id as string);
  for (const id of ids.slice(0, 2)) {
    for (const u of [c.a, c.b]) expect((await callApi(u.client, 'approveForfeit', { itemId: id })).status).toBe(200);
  }
  const s = await callApi(c.a.client, 'startSeason', { dreamTitle: 'Trip to Lisbon', firstWeekStart: WEEK }, { now: SUN });
  expect(s.status).toBe(200);
  return { ...c, forfeit: ids[0]!, forfeit2: ids[1]!, unapproved: ids[2]!, seasonId: s.body.data.seasonId as string };
}

const habits = (target = 3) => [{ title: 'Run', targetPerWeek: target }];
const save = (u: TestUser, forfeitItemId: string, h = habits(), now = SUN, weekStart = WEEK) =>
  callApi(u.client, 'saveDraft', { weekStart, habits: h, forfeitItemId }, { now });

describe('startSeason', () => {
  it('creates an active season; a second one is limit_exceeded', async () => {
    const { a, coupleId, seasonId } = await setup();
    const { data } = await admin.from('seasons').select('*').eq('id', seasonId).single();
    expect(data).toMatchObject({ couple_id: coupleId, dream_title: 'Trip to Lisbon', stamps_needed: 6, first_week_start: WEEK, status: 'active' });
    const again = await callApi(a.client, 'startSeason', { dreamTitle: 'Another', firstWeekStart: WEEK }, { now: SUN });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('limit_exceeded');
  });

  it('rejects bad input and a first week outside the options', async () => {
    const { a } = await makeCouple();
    const bad = await callApi(a.client, 'startSeason', { dreamTitle: '  ', firstWeekStart: WEEK }, { now: SUN });
    expect([bad.status, bad.body.code]).toEqual([400, 'invalid_input']);
    const stamps = await callApi(a.client, 'startSeason', { dreamTitle: 'X', stampsNeeded: 9, firstWeekStart: WEEK }, { now: SUN });
    expect([stamps.status, stamps.body.code]).toEqual([400, 'invalid_input']);
    const out = await callApi(a.client, 'startSeason', { dreamTitle: 'X', firstWeekStart: '2027-02-01' }, { now: SUN });
    expect([out.status, out.body.code]).toEqual([400, 'date_out_of_range']);
  });
});

describe('pact drafting and signing', () => {
  it('both save and sign: active with activation_date = week_start when signed the day before', async () => {
    const { a, b, forfeit, seasonId } = await setup();
    const r1 = await save(a, forfeit);
    expect(r1.status).toBe(200);
    const pactId = r1.body.data.pactId as string;
    expect((await save(b, forfeit, [{ title: 'Read', targetPerWeek: 7 }])).body.data.pactId).toBe(pactId);

    const { data: pact } = await admin.from('pacts').select('*').eq('id', pactId).single();
    expect(pact).toMatchObject({ status: 'draft', season_id: seasonId, week_start: WEEK });
    expect(pact!.settle_opens_at).toBe('2027-01-10T18:00:00+00:00');
    expect(pact!.finalize_at).toBe('2027-01-11T12:00:00+00:00');

    const s1 = await callApi(a.client, 'signPact', { pactId }, { now: SUN });
    expect(s1.body).toEqual({ ok: true, data: { status: 'draft' } });
    const s2 = await callApi(b.client, 'signPact', { pactId }, { now: SUN });
    expect(s2.body).toEqual({ ok: true, data: { status: 'active' } });
    const { data: after } = await admin.from('pacts').select('status, activation_date').eq('id', pactId).single();
    expect(after).toEqual({ status: 'active', activation_date: WEEK });
  });

  it('solo user cannot save a draft', async () => {
    const a = await makeUser();
    await callApi(a.client, 'createCouple', { timezone: 'Europe/London', displayName: 'A' });
    const r = await callApi(a.client, 'saveDraft', { weekStart: WEEK, habits: habits(), forfeitItemId: crypto.randomUUID() }, { now: SUN });
    expect([r.status, r.body.code]).toEqual([409, 'partner_missing']);
  });

  it('editing after one signature clears it and replaces the caller habits', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    await save(b, forfeit);
    await callApi(a.client, 'signPact', { pactId }, { now: SUN });
    expect((await admin.from('pacts').select('signed_by').eq('id', pactId).single()).data!.signed_by).toEqual([a.id]);
    await save(b, forfeit, [{ title: 'Swim', targetPerWeek: 2 }]);
    expect((await admin.from('pacts').select('signed_by').eq('id', pactId).single()).data!.signed_by).toEqual([]);
    const { data: hs } = await admin.from('habits').select('user_id, title').eq('pact_id', pactId);
    expect(hs!.filter((h) => h.user_id === b.id).map((h) => h.title)).toEqual(['Swim']);
    expect(hs!.filter((h) => h.user_id === a.id).map((h) => h.title)).toEqual(['Run']);
  });

  it('saving on an active pact is pact_locked', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    await save(b, forfeit);
    await callApi(a.client, 'signPact', { pactId }, { now: SUN });
    await callApi(b.client, 'signPact', { pactId }, { now: SUN });
    const r = await save(a, forfeit);
    expect([r.status, r.body.code]).toEqual([409, 'pact_locked']);
  });

  it('free tier with 2 habits is limit_exceeded; premium allows 3', async () => {
    const { a, forfeit } = await setup();
    const two = [{ title: 'Run', targetPerWeek: 3 }, { title: 'Read', targetPerWeek: 3 }];
    const r = await save(a, forfeit, two);
    expect([r.status, r.body.code]).toEqual([400, 'limit_exceeded']);
    const p = await setup({ premium: true });
    const three = [...two, { title: 'Swim', targetPerWeek: 1 }];
    expect((await save(p.a, p.forfeit, three)).status).toBe(200);
    const bad = await save(p.a, p.forfeit, [{ title: '', targetPerWeek: 1 }]);
    expect([bad.status, bad.body.code]).toEqual([400, 'invalid_input']);
  });

  it('signed Thursday with target 5 stays draft with target_too_high and clears signatures', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit, habits(5))).body.data.pactId as string;
    await save(b, forfeit, habits(2));
    expect((await callApi(a.client, 'signPact', { pactId }, { now: SUN })).body.data.status).toBe('draft');
    const r = await callApi(b.client, 'signPact', { pactId }, { now: THU });
    expect([r.status, r.body.code]).toEqual([400, 'target_too_high']);
    const { data } = await admin.from('pacts').select('status, signed_by, activation_date').eq('id', pactId).single();
    expect(data).toEqual({ status: 'draft', signed_by: [], activation_date: null });
  });

  it('saving mid-week already respects the days left', async () => {
    const { a, forfeit } = await setup();
    const r = await save(a, forfeit, habits(5), THU, '2027-01-04');
    expect([r.status, r.body.code]).toEqual([400, 'target_too_high']);
  });

  it('forfeit not approved by both, or vetoed, is forfeit_not_active', async () => {
    const { a, b, forfeit, forfeit2, unapproved } = await setup();
    const r = await save(a, unapproved);
    expect([r.status, r.body.code]).toEqual([409, 'forfeit_not_active']);
    expect((await save(a, forfeit2)).status).toBe(200);
    await callApi(b.client, 'vetoForfeit', { itemId: forfeit2 });
    const v = await save(b, forfeit2);
    expect([v.status, v.body.code]).toEqual([409, 'forfeit_not_active']);
  });

  it('weekStart outside the setup options is date_out_of_range', async () => {
    const { a, forfeit } = await setup();
    const r = await save(a, forfeit, habits(), SUN, '2027-02-01');
    expect([r.status, r.body.code]).toEqual([400, 'date_out_of_range']);
  });

  it('signPact needs both partners to have habits and a forfeit', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    const r = await callApi(a.client, 'signPact', { pactId }, { now: SUN });
    expect([r.status, r.body.code]).toEqual([409, 'partner_missing']);
    await save(b, forfeit);
    expect((await callApi(a.client, 'signPact', { pactId }, { now: SUN })).status).toBe(200);
    // A veto clears the forfeit from the draft: signing is blocked again.
    await callApi(b.client, 'vetoForfeit', { itemId: forfeit });
    const again = await callApi(a.client, 'signPact', { pactId }, { now: SUN });
    expect([again.status, again.body.code]).toEqual([409, 'partner_missing']);
  });

  it('signPact with a stale revision is pact_locked and does not sign', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    await save(b, forfeit);
    const { data: before } = await admin.from('pacts').select('revision').eq('id', pactId).single();
    const rev = before!.revision as number;
    await save(b, forfeit, [{ title: 'Read', targetPerWeek: 2 }]); // bumps the revision
    const stale = await callApi(a.client, 'signPact', { pactId, revision: rev }, { now: SUN });
    expect([stale.status, stale.body.code]).toEqual([409, 'pact_locked']);
    expect(stale.body.message).toBe('The pact changed. Review it and sign again.');
    const { data: cur } = await admin.from('pacts').select('revision, signed_by').eq('id', pactId).single();
    expect(cur!.signed_by).toEqual([]);
    const ok = await callApi(a.client, 'signPact', { pactId, revision: cur!.revision }, { now: SUN });
    expect(ok.body).toEqual({ ok: true, data: { status: 'draft' } });
  });

  it("signPact on another couple's pact is not_found", async () => {
    const { a, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    const other = await makeCouple();
    const r = await callApi(other.a.client, 'signPact', { pactId }, { now: SUN });
    expect([r.status, r.body.code]).toEqual([404, 'not_found']);
  });
});

describe('signature is tied to the content it validated', () => {
  it('sign_pact refuses a stale revision and bumps happen on every save', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    await save(b, forfeit);
    const rev = async () => (await admin.from('pacts').select('revision').eq('id', pactId).single()).data!.revision as number;
    const r0 = await rev();
    expect(r0).toBe(2);
    await save(b, forfeit, [{ title: 'Swim', targetPerWeek: 2 }]);
    expect(await rev()).toBe(r0 + 1);

    const stale = await admin.rpc('sign_pact', { p_pact: pactId, p_user: a.id, p_revision: r0, p_activation: WEEK });
    expect(stale.error).toBeNull();
    expect(stale.data).toEqual([{ outcome: 'changed', status: 'draft' }]);
    expect((await admin.from('pacts').select('signed_by').eq('id', pactId).single()).data!.signed_by).toEqual([]);

    const fresh = await admin.rpc('sign_pact', { p_pact: pactId, p_user: a.id, p_revision: r0 + 1, p_activation: WEEK });
    expect(fresh.data).toEqual([{ outcome: 'ok', status: 'draft' }]);
  });

  it('a save after the first signature clears it, so the second signature cannot activate', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    await save(b, forfeit);
    await callApi(a.client, 'signPact', { pactId }, { now: SUN });
    await save(b, forfeit, [{ title: 'Swim', targetPerWeek: 2 }]);
    const s = await callApi(b.client, 'signPact', { pactId }, { now: SUN });
    expect(s.body).toEqual({ ok: true, data: { status: 'draft' } });
    expect((await admin.from('pacts').select('status, signed_by').eq('id', pactId).single()).data)
      .toEqual({ status: 'draft', signed_by: [b.id] });
  });

  it('save_draft on a non-draft pact is refused by the database', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    await save(b, forfeit);
    await callApi(a.client, 'signPact', { pactId }, { now: SUN });
    await callApi(b.client, 'signPact', { pactId }, { now: SUN });
    const r = await admin.rpc('save_draft', {
      p_pact: pactId, p_user: a.id, p_forfeit: forfeit, p_habits: [{ title: 'X', target_per_week: 1 }],
    });
    expect(r.data).toBe('locked');
    const { data: hs } = await admin.from('habits').select('title').eq('pact_id', pactId).eq('user_id', a.id);
    expect(hs!.map((h) => h.title)).toEqual(['Run']);
  });

  it('a forfeit vetoed after save blocks activation: forfeit_not_active, signatures cleared', async () => {
    const { a, b, forfeit } = await setup();
    const pactId = (await save(a, forfeit)).body.data.pactId as string;
    await save(b, forfeit);
    expect((await callApi(a.client, 'signPact', { pactId }, { now: SUN })).status).toBe(200);
    await admin.from('forfeit_items').update({ vetoed_by: b.id }).eq('id', forfeit);
    const r = await callApi(b.client, 'signPact', { pactId }, { now: SUN });
    expect([r.status, r.body.code]).toEqual([409, 'forfeit_not_active']);
    expect((await admin.from('pacts').select('status, signed_by').eq('id', pactId).single()).data)
      .toEqual({ status: 'draft', signed_by: [] });
  });
});

describe('weekStart must be inside the active season (R13)', () => {
  it('no active season is no_active_season', async () => {
    const { a, forfeit, seasonId } = await setup();
    await admin.from('seasons').update({ status: 'missed' }).eq('id', seasonId);
    const r = await save(a, forfeit);
    expect([r.status, r.body.code]).toEqual([409, 'no_active_season']);
  });

  it('a week before the first season week is date_out_of_range', async () => {
    const { a, forfeit, seasonId } = await setup();
    await admin.from('seasons').update({ first_week_start: '2027-01-11' }).eq('id', seasonId);
    const r = await save(a, forfeit);
    expect([r.status, r.body.code]).toEqual([400, 'date_out_of_range']);
  });

  it('week 9 of the season is date_out_of_range; week 8 is fine', async () => {
    const { a, forfeit, seasonId } = await setup();
    await admin.from('seasons').update({ first_week_start: '2026-11-09' }).eq('id', seasonId); // WEEK is week 9
    const r = await save(a, forfeit);
    expect([r.status, r.body.code]).toEqual([400, 'date_out_of_range']);
    await admin.from('seasons').update({ first_week_start: '2026-11-16' }).eq('id', seasonId); // week 8
    expect((await save(a, forfeit)).status).toBe(200);
  });
});

describe('database guards', () => {
  it("a couple's pact date ranges can never overlap", async () => {
    const { a, forfeit, coupleId, seasonId } = await setup();
    expect((await save(a, forfeit)).status).toBe(200);
    const row = (week_start: string) => ({
      couple_id: coupleId, season_id: seasonId, week_start, status: 'draft',
      settle_opens_at: '2027-01-10T18:00:00Z', finalize_at: '2027-01-11T12:00:00Z',
    });
    const overlap = await admin.from('pacts').insert(row('2027-01-07'));
    expect(overlap.error?.code).toBe('23P01');
    expect((await admin.from('pacts').insert(row('2027-01-11'))).error).toBeNull();
  });

  it('delete_couple_if_empty only deletes a couple without members', async () => {
    const { coupleId } = await makeCouple();
    const kept = await admin.rpc('delete_couple_if_empty', { p_couple: coupleId });
    expect(kept.data).toBe(false);
    expect((await admin.from('couples').select('id').eq('id', coupleId)).data).toHaveLength(1);
    const { data: empty } = await admin.from('couples').insert({ timezone: 'Europe/London' }).select('id').single();
    const gone = await admin.rpc('delete_couple_if_empty', { p_couple: empty!.id });
    expect(gone.data).toBe(true);
  });
});
