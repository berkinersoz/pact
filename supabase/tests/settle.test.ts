import { describe, expect, it } from 'vitest';
import { computeWeekResults } from '../../packages/core/src/index.ts';
import { addPact, admin, callApi, callService, makeActivePact, makeCouple, type TestUser } from './helpers';

const THU = new Date('2027-01-07T12:00:00Z');
const OPENS = new Date('2027-01-10T18:00:00Z'); // default London pact, week 2027-01-04
const SETTLE = new Date('2027-01-10T18:30:00Z');
const OVERDUE = new Date('2027-01-11T13:00:00Z'); // past finalize_at (2027-01-11 12:00Z)

async function checkIns(u: TestUser, habitId: string, dates: string[], now: Date = THU) {
  for (const localDate of dates) {
    const r = await callApi(u.client, 'checkIn', { habitId, localDate }, { now });
    if (r.status !== 200) throw new Error(`checkIn failed: ${JSON.stringify(r.body)}`);
  }
}

async function confirmBoth(m: { a: TestUser; b: TestUser; pactId: string }, now: Date = SETTLE) {
  const r1 = await callApi(m.a.client, 'confirmSettle', { pactId: m.pactId }, { now });
  const r2 = await callApi(m.b.client, 'confirmSettle', { pactId: m.pactId }, { now });
  expect([r1.status, r2.status]).toEqual([200, 200]);
  return [r1, r2];
}

async function results(pactId: string) {
  const { data } = await admin.from('week_results').select('*').eq('pact_id', pactId);
  return data!;
}

/** Inserts an already-settled pact for the season (a past week). */
async function settledPact(coupleId: string, seasonId: string, weekStart: string, stamp: boolean) {
  const end = new Date(Date.parse(`${weekStart}T18:00:00Z`) + 6 * 86_400_000);
  const { error } = await admin.from('pacts').insert({
    couple_id: coupleId, season_id: seasonId, week_start: weekStart, status: 'settled', stamp,
    settle_opens_at: end.toISOString(), finalize_at: new Date(end.getTime() + 18 * 3_600_000).toISOString(),
    settled_at: end.toISOString(),
  });
  if (error) throw error;
}

async function seasonStatusOf(seasonId: string) {
  const { data } = await admin.from('seasons').select('status').eq('id', seasonId).single();
  return data!.status as string;
}

describe('confirmSettle', () => {
  it('before settle_opens_at -> 409 settle_not_open (Friday 20:30 schedule)', async () => {
    const m = await makeActivePact({ schedule: { weekday: 5, time: '20:30' }, weekStart: '2027-01-02' });
    const { data: pact } = await admin.from('pacts').select('settle_opens_at').eq('id', m.pactId).single();
    expect(new Date(pact!.settle_opens_at).toISOString()).toBe('2027-01-08T20:30:00.000Z');
    const early = await callApi(m.a.client, 'confirmSettle', { pactId: m.pactId }, { now: '2027-01-08T20:29:00Z' });
    expect([early.status, early.body.code]).toEqual([409, 'settle_not_open']);
    const onTime = await callApi(m.a.client, 'confirmSettle', { pactId: m.pactId }, { now: '2027-01-08T20:30:00Z' });
    expect(onTime.status).toBe(200);
    expect(onTime.body.data.finalized).toBe(false);
    const { data: after } = await admin.from('pacts').select('status, settle_confirmed_by').eq('id', m.pactId).single();
    expect(after).toEqual({ status: 'active', settle_confirmed_by: [m.a.id] });
  });

  it('both confirm -> settled, results match core', async () => {
    const m = await makeActivePact({ targetA: 2, targetB: 2 });
    await checkIns(m.a, m.habitA, ['2027-01-05', '2027-01-06']);
    await checkIns(m.b, m.habitB, ['2027-01-05']);
    const first = await callApi(m.a.client, 'confirmSettle', { pactId: m.pactId }, { now: OPENS });
    expect(first.status).toBe(200);
    expect(first.body.data.finalized).toBe(false);
    const expected = computeWeekResults({
      members: [m.a.id, m.b.id],
      habits: { [m.a.id]: [{ target: 2, count: 2 }], [m.b.id]: [{ target: 2, count: 1 }] },
      forfeitItemId: { [m.a.id]: m.forfeitId, [m.b.id]: m.forfeitId },
      rescues: [],
      openDebts: [],
    });
    expect(first.body.data.preview).toEqual(expected);
    expect(expected.results[m.b.id]).toEqual({ outcome: 'owes', forfeitItemId: m.forfeitId });

    const second = await callApi(m.b.client, 'confirmSettle', { pactId: m.pactId }, { now: SETTLE });
    expect(second.status).toBe(200);
    expect(second.body.data).toEqual({ finalized: true, preview: expected });

    const { data: pact } = await admin.from('pacts').select('status, stamp, settled_at').eq('id', m.pactId).single();
    expect(pact).toMatchObject({ status: 'settled', stamp: false });
    expect(pact!.settled_at).not.toBeNull();
    const rows = await results(m.pactId);
    expect(rows.find((r) => r.user_id === m.a.id)).toMatchObject({ outcome: 'delivered', forfeit_item_id: null, forfeit_status: 'none' });
    expect(rows.find((r) => r.user_id === m.b.id)).toMatchObject({ outcome: 'owes', forfeit_item_id: m.forfeitId, forfeit_status: 'owed' });

    // Confirming a settled pact returns the stored results; draft -> pact_locked; other couple -> 404.
    const again = await callApi(m.a.client, 'confirmSettle', { pactId: m.pactId }, { now: SETTLE });
    expect(again.body.data).toEqual({ finalized: true, preview: expected });
    const other = await makeCouple();
    const r404 = await callApi(other.a.client, 'confirmSettle', { pactId: m.pactId }, { now: SETTLE });
    expect([r404.status, r404.body.code]).toEqual([404, 'not_found']);
    const d = await makeActivePact();
    await admin.from('pacts').update({ status: 'draft' }).eq('id', d.pactId);
    const locked = await callApi(d.a.client, 'confirmSettle', { pactId: d.pactId }, { now: SETTLE });
    expect([locked.status, locked.body.code]).toEqual([409, 'pact_locked']);
  });

  it('simultaneous confirms finalise once', async () => {
    const m = await makeActivePact({ targetA: 1, targetB: 1 });
    await checkIns(m.a, m.habitA, ['2027-01-05']);
    await checkIns(m.b, m.habitB, ['2027-01-05']);
    const rs = await Promise.all([m.a, m.b, m.a, m.b].map((u) =>
      callApi(u.client, 'confirmSettle', { pactId: m.pactId }, { now: SETTLE })));
    expect(rs.map((r) => r.status)).toEqual([200, 200, 200, 200]);
    expect(rs.some((r) => r.body.data.finalized)).toBe(true);
    const rows = await results(m.pactId);
    expect(rows.map((r) => r.user_id).sort()).toEqual([m.a.id, m.b.id].sort());
    const { data: pact } = await admin.from('pacts').select('status, stamp, settled_at, settle_confirmed_by').eq('id', m.pactId).single();
    expect(pact).toMatchObject({ status: 'settled', stamp: true });
    expect([...pact!.settle_confirmed_by].sort()).toEqual([m.a.id, m.b.id].sort());
    // A later finalisation attempt changes nothing.
    await callApi(m.a.client, 'confirmSettle', { pactId: m.pactId }, { now: SETTLE });
    await callService('finalizeDue', {}, { now: OVERDUE });
    const { data: later } = await admin.from('pacts').select('settled_at').eq('id', m.pactId).single();
    expect(later!.settled_at).toBe(pact!.settled_at);
    expect(await results(m.pactId)).toHaveLength(2);
  });
});

describe('rescues at settle-up', () => {
  it('rescue applied creates a debt; next week reverse rescue repays it', async () => {
    const m = await makeActivePact({ targetA: 1, targetB: 2 });
    await checkIns(m.a, m.habitA, ['2027-01-05']);
    const res1 = await callApi(m.a.client, 'rescue', { pactId: m.pactId, act: 'Cooked dinner' }, { now: THU });
    expect(res1.status).toBe(200);
    const [, c1] = await confirmBoth(m);
    expect(c1.body.data.finalized).toBe(true);
    expect(c1.body.data.preview.results[m.b.id]).toEqual({ outcome: 'rescued', forfeitItemId: null });
    const rows1 = await results(m.pactId);
    expect(rows1.find((r) => r.user_id === m.b.id)).toMatchObject({ outcome: 'rescued', forfeit_status: 'none' });
    const { data: r1 } = await admin.from('rescues').select('outcome').eq('id', res1.body.data.rescueId).single();
    expect(r1!.outcome).toBe('applied');
    const { data: debts1 } = await admin.from('rescue_debts').select('*').eq('rescue_id', res1.body.data.rescueId);
    expect(debts1).toHaveLength(1);
    expect(debts1![0]).toMatchObject({ owed_by: m.b.id, owed_to: m.a.id, repaid_by_rescue_id: null });

    // Week 2: B delivers, A misses, B rescues A -> repays B's debt, no new debt.
    const w2 = await addPact(m, { weekStart: '2027-01-11', signAt: '2027-01-10T19:00:00Z', forfeitId: m.forfeitId, targetA: 2, targetB: 1 });
    const THU2 = new Date('2027-01-14T12:00:00Z');
    await checkIns(m.b, w2.habitB, ['2027-01-12'], THU2);
    const res2 = await callApi(m.b.client, 'rescue', { pactId: w2.pactId, act: 'Walked the dog' }, { now: THU2 });
    expect(res2.status).toBe(200);
    await confirmBoth({ ...m, pactId: w2.pactId }, new Date('2027-01-17T18:30:00Z'));
    const { data: debt } = await admin.from('rescue_debts').select('*').eq('id', debts1![0]!.id).single();
    expect(debt!.repaid_by_rescue_id).toBe(res2.body.data.rescueId);
    const { data: debts2 } = await admin.from('rescue_debts').select('id').eq('rescue_id', res2.body.data.rescueId);
    expect(debts2).toHaveLength(0);
    expect((await results(w2.pactId)).find((r) => r.user_id === m.a.id)).toMatchObject({ outcome: 'rescued', forfeit_status: 'none' });
  });

  it('a rescue whose rescuer missed is void and the rescued partner owes', async () => {
    const m = await makeActivePact({ targetA: 2, targetB: 2 });
    await checkIns(m.a, m.habitA, ['2027-01-05']);
    const res = await callApi(m.a.client, 'rescue', { pactId: m.pactId, act: 'Ironed shirts' }, { now: THU });
    expect(res.status).toBe(200);
    await confirmBoth(m);
    const { data: r } = await admin.from('rescues').select('outcome').eq('id', res.body.data.rescueId).single();
    expect(r!.outcome).toBe('void');
    const rows = await results(m.pactId);
    expect(rows.find((x) => x.user_id === m.b.id)).toMatchObject({ outcome: 'owes', forfeit_status: 'owed' });
    expect(rows.find((x) => x.user_id === m.a.id)).toMatchObject({ outcome: 'owes', forfeit_status: 'owed' });
    const { data: debts } = await admin.from('rescue_debts').select('id').eq('rescue_id', res.body.data.rescueId);
    expect(debts).toHaveLength(0);
  });

  it('settlement uses only check-ins of that pact', async () => {
    const m = await makeActivePact({ targetA: 1, targetB: 1 });
    await checkIns(m.a, m.habitA, ['2027-01-05']);
    await checkIns(m.b, m.habitB, ['2027-01-05']);
    await confirmBoth(m);
    // Week 2: A's week-1 check-in must not count.
    const w2 = await addPact(m, { weekStart: '2027-01-11', signAt: '2027-01-10T19:00:00Z', forfeitId: m.forfeitId, targetA: 1, targetB: 1 });
    await checkIns(m.b, w2.habitB, ['2027-01-12'], new Date('2027-01-14T12:00:00Z'));
    const [, c] = await confirmBoth({ ...m, pactId: w2.pactId }, new Date('2027-01-17T18:30:00Z'));
    expect(c.body.data.preview.results[m.a.id].outcome).toBe('owes');
    expect(c.body.data.preview.results[m.b.id].outcome).toBe('delivered');
    expect((await results(w2.pactId)).find((r) => r.user_id === m.a.id)).toMatchObject({ outcome: 'owes' });
  });
});

describe('finalizeDue', () => {
  it('settles overdue pacts and is idempotent', async () => {
    const m = await makeActivePact({ targetA: 1, targetB: 1 });
    await checkIns(m.a, m.habitA, ['2027-01-05']);
    // A draft for a past week: only one partner saved, nobody signed.
    const d = await makeCouple();
    const { data: items } = await admin.from('forfeit_items').select('id').eq('couple_id', d.coupleId).order('title').limit(1);
    for (const u of [d.a, d.b]) await callApi(u.client, 'approveForfeit', { itemId: items![0]!.id });
    const SIGN = new Date('2027-01-03T12:00:00Z');
    await callApi(d.a.client, 'startSeason', { dreamTitle: 'Bike', firstWeekStart: '2027-01-04' }, { now: SIGN });
    const draft = await callApi(d.a.client, 'saveDraft',
      { weekStart: '2027-01-04', habits: [{ title: 'Swim', targetPerWeek: 2 }], forfeitItemId: items![0]!.id }, { now: SIGN });
    expect(draft.status).toBe(200);

    // Not due yet: nothing happens to either.
    const early = await callService('finalizeDue', {}, { now: SETTLE });
    expect(early.status).toBe(200);
    expect((await admin.from('pacts').select('status').eq('id', m.pactId).single()).data!.status).toBe('active');
    expect((await admin.from('pacts').select('status').eq('id', draft.body.data.pactId).single()).data!.status).toBe('draft');

    const r1 = await callService('finalizeDue', {}, { now: OVERDUE });
    expect(r1.status).toBe(200);
    const { data: p1 } = await admin.from('pacts').select('status, stamp, settled_at').eq('id', m.pactId).single();
    expect(p1).toMatchObject({ status: 'settled', stamp: false });
    const rows = await results(m.pactId);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => r.user_id === m.b.id)).toMatchObject({ outcome: 'owes', forfeit_status: 'owed' });
    const { data: dp } = await admin.from('pacts').select('status, stamp').eq('id', draft.body.data.pactId).single();
    expect(dp).toEqual({ status: 'settled', stamp: false });
    expect(await results(draft.body.data.pactId)).toHaveLength(0);

    const r2 = await callService('finalizeDue', {}, { now: OVERDUE });
    expect(r2.status).toBe(200);
    const { data: p2 } = await admin.from('pacts').select('settled_at').eq('id', m.pactId).single();
    expect(p2!.settled_at).toBe(p1!.settled_at);
    expect(await results(m.pactId)).toHaveLength(2);
  });

  it('only the service key may call it, and the service key may call nothing else', async () => {
    const u = await makeActivePact();
    const asUser = await callApi(u.a.client, 'finalizeDue', {}, { now: OVERDUE });
    expect(asUser.status).toBe(403);
    expect(asUser.body.ok).toBe(false);
    const other = await callService('checkIn', { habitId: u.habitA }, { now: THU });
    expect([other.status, other.body.code]).toEqual([401, 'unauthenticated']);
  });
});

describe('dream progress', () => {
  it('sixth stamp marks season earned', async () => {
    const m = await makeActivePact({ targetA: 1, targetB: 1 });
    await admin.from('seasons').update({ first_week_start: '2026-11-30' }).eq('id', m.seasonId);
    for (const w of ['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28']) {
      await settledPact(m.coupleId, m.seasonId, w, true);
    }
    await checkIns(m.a, m.habitA, ['2027-01-05']);
    await checkIns(m.b, m.habitB, ['2027-01-06']);
    await callApi(m.a.client, 'confirmSettle', { pactId: m.pactId }, { now: SETTLE });
    expect(await seasonStatusOf(m.seasonId)).toBe('active');
    const r = await callApi(m.b.client, 'confirmSettle', { pactId: m.pactId }, { now: SETTLE });
    expect(r.body.data.preview.stamp).toBe(true);
    expect(await seasonStatusOf(m.seasonId)).toBe('earned');
  });

  it('a season with 8 elapsed weeks and 5 stamps is missed even if 3 of those weeks had no pact', async () => {
    const c = await makeCouple();
    const SIGN = new Date('2027-01-03T12:00:00Z');
    const s = await callApi(c.a.client, 'startSeason', { dreamTitle: 'Boat', firstWeekStart: '2027-01-04' }, { now: SIGN });
    const seasonId = s.body.data.seasonId as string;
    // Stamps in weeks 1, 2, 3, 5, 6; weeks 4, 7 and 8 have no pact.
    for (const w of ['2027-01-04', '2027-01-11', '2027-01-18', '2027-02-01', '2027-02-08']) {
      await settledPact(c.coupleId, seasonId, w, true);
    }
    // 7 weeks elapsed (Mon 2027-02-22): one stamp still possible.
    await callService('finalizeDue', {}, { now: '2027-02-22T12:00:00Z' });
    expect(await seasonStatusOf(seasonId)).toBe('active');
    // 8 weeks elapsed (Mon 2027-03-01): missed.
    await callService('finalizeDue', {}, { now: '2027-03-01T12:00:00Z' });
    expect(await seasonStatusOf(seasonId)).toBe('missed');
  });
});

describe('dream progress: last week', () => {
  it('settling the 8th week decides the season at once (settled weeks count as elapsed)', async () => {
    const m = await makeActivePact({ targetA: 1, targetB: 1 });
    // The pact (week of 2027-01-04) is season week 8; stamps in weeks 1-5 only.
    await admin.from('seasons').update({ first_week_start: '2026-11-16' }).eq('id', m.seasonId);
    for (const w of ['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14']) {
      await settledPact(m.coupleId, m.seasonId, w, true);
    }
    // Sunday evening of week 8: the date-based count is still 7 weeks, and nobody checked in.
    await confirmBoth(m, SETTLE);
    expect(await seasonStatusOf(m.seasonId)).toBe('missed');
  });
});

describe('serveForfeit', () => {
  it('only the receiver can serve a forfeit', async () => {
    const m = await makeActivePact({ targetA: 1, targetB: 1 });
    await checkIns(m.a, m.habitA, ['2027-01-05']);
    // Not settled yet: nothing owed.
    const early = await callApi(m.a.client, 'serveForfeit', { pactId: m.pactId }, { now: SETTLE });
    expect([early.status, early.body.code]).toEqual([404, 'not_found']);
    await confirmBoth(m);

    const owner = await callApi(m.b.client, 'serveForfeit', { pactId: m.pactId }, { now: SETTLE });
    expect([owner.status, owner.body.code]).toEqual([403, 'not_your_habit']);
    const stranger = await makeCouple();
    const r404 = await callApi(stranger.a.client, 'serveForfeit', { pactId: m.pactId }, { now: SETTLE });
    expect([r404.status, r404.body.code]).toEqual([404, 'not_found']);

    const ok = await callApi(m.a.client, 'serveForfeit', { pactId: m.pactId }, { now: '2027-01-12T09:00:00Z' });
    expect(ok.status).toBe(200);
    const { data: row } = await admin.from('week_results').select('forfeit_status, served_at')
      .eq('pact_id', m.pactId).eq('user_id', m.b.id).single();
    expect(row!.forfeit_status).toBe('served');
    expect(new Date(row!.served_at).toISOString()).toBe('2027-01-12T09:00:00.000Z');
    const again = await callApi(m.a.client, 'serveForfeit', { pactId: m.pactId }, { now: '2027-01-13T09:00:00Z' });
    expect(again.status).toBe(200);
    const { data: same } = await admin.from('week_results').select('served_at')
      .eq('pact_id', m.pactId).eq('user_id', m.b.id).single();
    expect(same!.served_at).toBe(row!.served_at);

    // Both delivered: nothing to serve.
    const n = await makeActivePact({ targetA: 1, targetB: 1 });
    await checkIns(n.a, n.habitA, ['2027-01-05']);
    await checkIns(n.b, n.habitB, ['2027-01-05']);
    await confirmBoth(n);
    const none = await callApi(n.a.client, 'serveForfeit', { pactId: n.pactId }, { now: SETTLE });
    expect([none.status, none.body.code]).toEqual([404, 'not_found']);
  });
});
