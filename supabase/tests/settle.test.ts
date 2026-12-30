import { describe, expect, it } from 'vitest';
import {
  admin, callApi, dreamRow, joinPartner, makeCouple, makeDream, makeHabit, makeSealedHabit, makeSolo, MON, ok, plantSteps, refused, rows,
  snapshots, weeksOf,
} from './helpers';
import type { TestUser } from './helpers';

const OPENS = '2027-01-10T18:00:00Z';
const SUN = '2027-01-10T18:30:00Z';
const FINAL = '2027-01-11T12:00:00Z';
const day = (n: number) => `2027-01-${String(n).padStart(2, '0')}`;

/** Check-ins on the first `count` days of the week that starts on `from`. */
async function plant(u: TestUser, habitId: string, count: number, from = 4) {
  if (count === 0) return;
  await rows(admin.from('checkins').insert(
    Array.from({ length: count }, (_, i) => ({ habit_id: habitId, user_id: u.id, local_date: day(from + i) })),
  ).select('id'));
}

/** A couple with one counting habit each since Monday, target 1, and this many check-ins in W1. */
async function couple(aCount = 1, bCount = 1, over: { a?: object; b?: object } = {}) {
  const m = await makeCouple();
  const aHabit = await makeSealedHabit(m.a, m.b, { target: 1, favour: { title: 'Tea in bed' }, ...over.a });
  const bHabit = await makeSealedHabit(m.b, m.a, { target: 1, favour: { title: 'A long walk' }, ...over.b });
  await plant(m.a, aHabit, aCount);
  await plant(m.b, bHabit, bCount);
  const [week] = await weeksOf(m.coupleId);
  return { ...m, aHabit, bHabit, weekId: week!.id };
}
const jar = (coupleId: string) => rows(admin.from('jar_entries').select('*').eq('couple_id', coupleId));
const favourOf = async (habitId: string) => (await rows(admin.from('habits').select('favour_id').eq('id', habitId)))[0]!.favour_id as string;

describe('confirmWeek', () => {
  it('opens at the settle time, and only for a couple', async () => {
    const m = await couple();
    expect(await refused(m.a.client, 'confirmWeek', { weekId: m.weekId }, '2027-01-10T17:59:00Z')).toEqual([409, 'settle_not_open']);
    const solo = await makeSolo();
    await makeHabit(solo.a);
    const [w] = await weeksOf(solo.coupleId);
    expect(await refused(solo.a.client, 'confirmWeek', { weekId: w!.id }, '2027-01-10T17:59:00Z')).toEqual([409, 'partner_missing']);
    expect(await refused(solo.a.client, 'confirmWeek', { weekId: m.weekId }, SUN)).toEqual([404, 'not_found']);
  });

  it('one confirms and sees a preview; the other makes it final', async () => {
    const m = await couple(1, 0);
    const first = await ok(m.a.client, 'confirmWeek', { weekId: m.weekId }, OPENS);
    expect(first.final).toBe(false);
    expect(await jar(m.coupleId)).toEqual([]);
    // Confirming again changes nothing.
    expect((await ok(m.a.client, 'confirmWeek', { weekId: m.weekId }, SUN)).final).toBe(false);
    const second = await ok(m.b.client, 'confirmWeek', { weekId: m.weekId }, SUN);
    expect(second.final).toBe(true);
    for (const r of [first.result, second.result]) {
      expect(r.good).toBe(false);
      expect(r.step).toBeNull();
      expect(r.jar).toEqual([{ habitId: m.bHabit, favourId: await favourOf(m.bHabit), owedBy: m.b.id, owedTo: m.a.id }]);
      expect(r.habits).toHaveLength(2);
      expect(r.habits).toEqual(expect.arrayContaining([
        { habitId: m.aHabit, userId: m.a.id, target: 1, count: 1, kept: true },
        { habitId: m.bHabit, userId: m.b.id, target: 1, count: 0, kept: false },
      ]));
    }
    expect((await weeksOf(m.coupleId))[0]).toMatchObject({ status: 'final', good: false });
    expect((await snapshots(m.bHabit))[0]).toMatchObject({ count: 0, kept: false });
    // Reading it again gives the same answer.
    expect(await ok(m.a.client, 'confirmWeek', { weekId: m.weekId }, SUN)).toEqual(second);
  });

  it('both at the same moment: one settlement, one step, no duplicates', async () => {
    const m = await couple(1, 1);
    const extra = await makeSealedHabit(m.a, m.b, { countsTowardDream: false });
    const dreamId = await makeDream(m.a, m.b);
    const both = await Promise.all([m.a, m.b].map((u) => callApi(u.client, 'confirmWeek', { weekId: m.weekId }, { now: SUN })));
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(await jar(m.coupleId)).toMatchObject([{ habit_id: extra }]);
    expect((await weeksOf(m.coupleId))[0]).toMatchObject({ status: 'final', dream_id: dreamId, step_number: 1 });
  });
});

describe('favours', () => {
  it("one for each habit that slipped, each with its own favour", async () => {
    const m = await couple(0, 1);
    const second = await makeSealedHabit(m.a, m.b, { what: 'read', favour: { title: 'Breakfast' } });
    await ok(m.a.client, 'sync', {}, FINAL);
    const entries = await jar(m.coupleId);
    expect(entries).toHaveLength(2);
    expect(entries).toEqual(expect.arrayContaining([
      expect.objectContaining({ habit_id: m.aHabit, favour_id: await favourOf(m.aHabit), owed_by: m.a.id, owed_to: m.b.id, status: 'todo' }),
      expect.objectContaining({ habit_id: second, favour_id: await favourOf(second), owed_by: m.a.id, owed_to: m.b.id, status: 'todo' }),
    ]));
    expect(entries[0]!.favour_id).not.toBe(entries[1]!.favour_id);
  });

  it('the one who receives it marks it done; a memory can come later', async () => {
    const m = await couple(0, 1);
    await ok(m.a.client, 'sync', {}, FINAL);
    const entryId = (await jar(m.coupleId))[0]!.id;
    expect(await refused(m.a.client, 'markFavourDone', { entryId }, FINAL)).toEqual([403, 'not_your_habit']);
    expect(await refused((await makeCouple()).a.client, 'markFavourDone', { entryId }, FINAL)).toEqual([404, 'not_found']);
    expect(await refused(m.b.client, 'markFavourDone', { entryId, memory: 'x'.repeat(81) }, FINAL)).toEqual([400, 'invalid_input']);
    expect(await refused(m.b.client, 'markFavourDone', { entryId, photoPath: `${m.coupleId}/${m.a.id}/x.jpg` }, FINAL)).toEqual([400, 'invalid_input']);
    await ok(m.b.client, 'markFavourDone', { entryId }, '2027-01-12T10:00:00Z');
    const photoPath = `${m.coupleId}/${m.b.id}/x.jpg`;
    await ok(m.b.client, 'markFavourDone', { entryId, memory: 'Best tea yet', photoPath }, '2027-01-13T10:00:00Z');
    const [e] = await jar(m.coupleId);
    expect(e).toMatchObject({ status: 'done', memory: 'Best tea yet', photo_path: photoPath });
    expect(Date.parse(e!.done_at)).toBe(Date.parse('2027-01-12T10:00:00Z'));
  });

  it('a partner who joined during the week, habits not sealed: nothing is owed', async () => {
    const { a, coupleId } = await makeSolo();
    await makeHabit(a);
    await joinPartner(a);
    await ok(a.client, 'sync', {}, '2027-01-11T11:59:00Z');
    expect((await weeksOf(coupleId))[0]!.status).toBe('open');
    await ok(a.client, 'sync', {}, FINAL);
    expect((await weeksOf(coupleId))[0]).toMatchObject({ status: 'final', good: false });
    expect(await jar(coupleId)).toEqual([]);
  });
});

describe('steps', () => {
  it('both keep every counting habit; one that does not count slips: a step and a favour', async () => {
    const m = await couple(1, 1);
    await makeSealedHabit(m.b, m.a, { countsTowardDream: false });
    const dreamId = await makeDream(m.a, m.b);
    await ok(m.a.client, 'confirmWeek', { weekId: m.weekId }, SUN);
    const r = await ok(m.b.client, 'confirmWeek', { weekId: m.weekId }, SUN);
    expect(r.result).toMatchObject({ good: true, step: { dreamId, number: 1, arrived: false } });
    expect(r.result.jar).toHaveLength(1);
  });

  it('a slower week takes nothing away', async () => {
    const m = await couple(1, 0);
    const dreamId = await makeDream(m.a, m.b);
    await plantSteps(m.coupleId, dreamId, 2);
    await ok(m.a.client, 'sync', {}, FINAL);
    expect((await weeksOf(m.coupleId)).at(-2)).toMatchObject({ status: 'final', good: false, step_number: null });
    expect((await admin.rpc('steps_taken', { p_dream: dreamId })).data).toBe(2);
    expect((await dreamRow(dreamId)).status).toBe('active');
  });

  it('twenty slower weeks in a row: the Dream is still on', async () => {
    const m = await couple(0, 0);
    const dreamId = await makeDream(m.a, m.b);
    await ok(m.a.client, 'sync', {}, '2027-05-24T13:00:00Z');
    const weeks = await weeksOf(m.coupleId);
    expect(weeks.filter((w) => w.status === 'final')).toHaveLength(20);
    expect((await dreamRow(dreamId)).status).toBe('active');
  }, 30_000);

  it('needs a counting habit from both', async () => {
    const m = await couple(1, 1, { b: { countsTowardDream: false } });
    await makeDream(m.a, m.b);
    await ok(m.a.client, 'sync', {}, FINAL);
    expect((await weeksOf(m.coupleId))[0]).toMatchObject({ status: 'final', good: false, step_number: null });
  });

  it('a Dream agreed after the week ended earns no step for it', async () => {
    const m = await couple(1, 1);
    await makeDream(m.a, m.b, {}, '2027-01-11T09:00:00Z');
    await ok(m.a.client, 'sync', {}, FINAL);
    expect((await weeksOf(m.coupleId))[0]).toMatchObject({ status: 'final', good: true, dream_id: null, step_number: null });
  });

  it('the last step: the Dream arrives and the next one can be sent', async () => {
    const m = await couple(1, 1);
    const dreamId = await makeDream(m.a, m.b, { steps: 4 });
    await plantSteps(m.coupleId, dreamId, 3);
    // A request to change the steps ends with the Dream.
    const picture = { kind: 'postcard', postcard: 'lisbon' };
    await ok(m.a.client, 'sendDreamOffer', { dreamId, seenOfferId: null, name: 'Lisbon', steps: 6, picture }, MON);
    const first = await ok(m.a.client, 'confirmWeek', { weekId: m.weekId }, SUN);
    expect(first.result.step).toEqual({ dreamId, number: 4, arrived: true });
    expect((await dreamRow(dreamId)).status).toBe('active');
    const r = await ok(m.b.client, 'confirmWeek', { weekId: m.weekId }, SUN);
    expect(r.result.step).toEqual({ dreamId, number: 4, arrived: true });
    expect(await dreamRow(dreamId)).toMatchObject({ status: 'arrived', arrived_on: '2027-01-10', steps: 4 });
    expect(await rows(admin.from('dream_offers').select('id').eq('dream_id', dreamId).eq('status', 'open'))).toEqual([]);
    const next = await ok(m.b.client, 'saveDream', { name: 'Rome' }, SUN);
    const s = await ok(m.b.client, 'sendDreamOffer', { dreamId: next.dreamId, seenOfferId: null, name: 'Rome', steps: 8, picture }, SUN);
    expect(s.status).toBe('sent');
  });
});

describe('without anyone confirming', () => {
  it('final 18 hours after settle-up opens', async () => {
    const m = await couple();
    await ok(m.a.client, 'sync', {}, '2027-01-11T11:59:00Z');
    expect((await weeksOf(m.coupleId))[0]!.status).toBe('open');
    await ok(m.a.client, 'sync', {}, FINAL);
    expect((await weeksOf(m.coupleId))[0]).toMatchObject({ status: 'final', good: true });
  });

  it('on your own: final at the settle time, nothing owed', async () => {
    const { a, coupleId } = await makeSolo();
    const h = await makeHabit(a);
    await ok(a.client, 'sync', {}, OPENS);
    expect((await weeksOf(coupleId))[0]).toMatchObject({ status: 'final', good: false, step_number: null });
    expect((await snapshots(h.habitId))[0]).toMatchObject({ count: 0, kept: false });
    expect(await jar(coupleId)).toEqual([]);
  });

  it('nobody opened the app for two weeks: every week settles once, in order', async () => {
    const m = await couple(0, 1);
    const dreamId = await makeDream(m.a, m.b);
    await plant(m.a, m.aHabit, 1, 11);
    await plant(m.b, m.bHabit, 1, 11);
    await plant(m.a, m.aHabit, 1, 18);
    await plant(m.b, m.bHabit, 1, 18);
    const at = '2027-01-26T09:00:00Z';
    await Promise.all([ok(m.a.client, 'sync', {}, at), ok(m.b.client, 'sync', {}, at)]);
    const seen = async () => (await weeksOf(m.coupleId)).map((w) => [w.week_start, w.status, w.step_number]);
    const expected = [[day(4), 'final', null], [day(11), 'final', 1], [day(18), 'final', 2], [day(25), 'open', null]];
    expect(await seen()).toEqual(expected);
    await ok(m.a.client, 'sync', {}, at);
    expect(await seen()).toEqual(expected);
    expect(await jar(m.coupleId)).toHaveLength(1);
    expect((await admin.rpc('steps_taken', { p_dream: dreamId })).data).toBe(2);
  });

  it('a check-in that lands while the week is being settled is counted', async () => {
    const m = await couple(0, 1);
    const before = (await admin.rpc('week_snapshot', { p_week: m.weekId })).data as { revision: number };
    await ok(m.a.client, 'checkIn', { habitId: m.aHabit, localDate: day(9) }, SUN);
    const r = await admin.rpc('finalize_week', {
      p_week: m.weekId, p_now: FINAL, p_revision: before.revision, p_payload: { habits: [], jar: [], good: false },
    });
    expect(r.error).toBeNull();
    expect(r.data).toBe('stale');
    expect((await weeksOf(m.coupleId))[0]!.status).toBe('open');
    await ok(m.a.client, 'sync', {}, FINAL);
    expect((await snapshots(m.aHabit))[0]).toMatchObject({ count: 1, kept: true });
    expect((await weeksOf(m.coupleId))[0]!.good).toBe(true);
  });
});

describe('how the week felt', () => {
  it('opens with settle-up; you see the other answer once you gave yours', async () => {
    const m = await couple();
    expect(await refused(m.a.client, 'answerWeek', { weekId: m.weekId, feeling: 'warm' }, MON)).toEqual([409, 'settle_not_open']);
    expect(await refused(m.a.client, 'answerWeek', { weekId: m.weekId, feeling: 'fine' }, SUN)).toEqual([400, 'invalid_input']);
    expect(await refused(m.a.client, 'answerWeek', { weekId: m.weekId, feeling: 'warm', bestMoment: 'x'.repeat(81) }, SUN)).toEqual([400, 'invalid_input']);
    expect(await refused((await makeCouple()).a.client, 'answerWeek', { weekId: m.weekId, feeling: 'warm' }, SUN)).toEqual([404, 'not_found']);
    await ok(m.a.client, 'answerWeek', { weekId: m.weekId, feeling: 'warm' }, SUN);
    await ok(m.a.client, 'answerWeek', { weekId: m.weekId, feeling: 'wonderful', bestMoment: 'Sunday soup' }, SUN);
    const read = (u: TestUser) => rows(u.client.from('week_feelings').select('user_id, feeling, best_moment').eq('week_id', m.weekId));
    expect(await read(m.a)).toEqual([{ user_id: m.a.id, feeling: 'wonderful', best_moment: 'Sunday soup' }]);
    expect(await read(m.b)).toEqual([]);
    await ok(m.b.client, 'answerWeek', { weekId: m.weekId, feeling: 'steady' }, FINAL);
    expect(await read(m.b)).toHaveLength(2);
    expect(await refused(m.a.client, 'answerWeek', { weekId: m.weekId, feeling: 'heavy' }, FINAL)).toEqual([409, 'week_finalized']);
  });
});
