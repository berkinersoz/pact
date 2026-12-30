import { describe, expect, it } from 'vitest';
import {
  admin, callApi, habitRow, joinPartner, makeCouple, makeHabit, makeSealedHabit, makeSolo, menuFavour, MON, ok, openOffer, refused, rows,
  snapshots, weeksOf,
} from './helpers';

const WED = '2027-01-06T12:00:00Z';
const THU = '2027-01-07T12:00:00Z';
const NEXT_MON = '2027-01-11T09:00:00Z';
const TEA = { title: 'Tea in bed' };

/** A's habit, waiting for B, with its first offer. */
async function waiting(over: object = {}, at = MON) {
  const m = await makeCouple();
  const favour = await menuFavour(m.coupleId);
  const h = await makeHabit(m.a, { favour: { id: favour.id }, ...over }, at);
  return { ...m, favour, habitId: h.habitId, offerId: h.offerId! };
}
const terms = (favourId: string, over: object = {}) => ({ target: 3, cue: 'at noon', favour: { id: favourId }, ...over });
const status = async (habitId: string) => (await habitRow(habitId))?.status;

/** A started alone on Monday, then B joined. */
async function startedAlone(over: object = {}) {
  const { a, coupleId } = await makeSolo();
  const { habitId } = await makeHabit(a, { countsTowardDream: true, ...over });
  const b = await joinPartner(a);
  return { a, b, coupleId, habitId };
}

describe('sealing', () => {
  it('the partner seals mid-week: starts that day at a lowered target, with its favour', async () => {
    const m = await waiting({ target: 5 });
    expect(await ok(m.b.client, 'sealHabit', { habitId: m.habitId, offerId: m.offerId }, THU)).toEqual({ status: 'active' });
    expect(await habitRow(m.habitId)).toMatchObject({ status: 'active', sealed: true, active_from: '2027-01-07', target: 5 });
    expect(await snapshots(m.habitId)).toMatchObject([{ week: '2027-01-04', first_day: '2027-01-07', target: 4, favour_id: m.favour.id }]);
    expect(await rows(m.a.client.from('active_favours').select('id'))).toEqual([{ id: m.favour.id }]);
    expect(await refused(m.a.client, 'checkIn', { habitId: m.habitId, localDate: '2027-01-06' }, THU)).toEqual([400, 'date_out_of_range']);
  });

  it('nobody seals their own offer, and only a member can seal', async () => {
    const m = await waiting();
    const seal = { habitId: m.habitId, offerId: m.offerId };
    expect(await refused(m.a.client, 'sealHabit', seal, MON)).toEqual([403, 'not_your_habit']);
    const other = await makeCouple();
    expect(await refused(other.a.client, 'sealHabit', seal, MON)).toEqual([404, 'not_found']);
    expect(await status(m.habitId)).toBe('waiting');
  });

  it('sealing twice: the second one is told it has changed', async () => {
    const m = await waiting();
    const seal = { habitId: m.habitId, offerId: m.offerId };
    const both = await Promise.all([1, 2].map(() => callApi(m.b.client, 'sealHabit', seal, { now: MON })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await snapshots(m.habitId)).toHaveLength(1);
  });

  it('during settle-up it joins this week with a target of 1; after the week is final, the next', async () => {
    const m = await waiting({ target: 5 }, '2027-01-10T10:00:00Z');
    await makeSealedHabit(m.b, m.a);
    await ok(m.b.client, 'sealHabit', { habitId: m.habitId, offerId: m.offerId }, '2027-01-10T19:00:00Z');
    expect(await snapshots(m.habitId)).toMatchObject([{ week: '2027-01-04', target: 1 }]);

    const n = await waiting({ target: 5 }, '2027-01-10T10:00:00Z');
    await makeSealedHabit(n.b, n.a);
    await admin.from('weeks').update({ status: 'final' }).eq('couple_id', n.coupleId);
    await ok(n.b.client, 'sealHabit', { habitId: n.habitId, offerId: n.offerId }, '2027-01-10T19:00:00Z');
    expect(await snapshots(n.habitId)).toEqual([]);
    await ok(n.a.client, 'sync', {}, NEXT_MON);
    expect(await snapshots(n.habitId)).toMatchObject([{ week: '2027-01-11', first_day: '2027-01-11', target: 5 }]);
  });
});

describe('suggesting a change', () => {
  it('the owner takes all of it: sealed at once', async () => {
    const m = await waiting();
    const s = await ok(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: m.offerId, ...terms(m.favour.id, { target: 2, cue: 'after work' }), note: 'Easier on you' }, MON);
    expect(s.status).toBe('sent');
    expect(await openOffer(m.habitId)).toMatchObject({ id: s.offerId, from_user: m.b.id, target: 2, note: 'Easier on you' });
    const r = await ok(m.a.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: s.offerId, ...terms(m.favour.id, { target: 2, cue: ' after work ' }) }, WED);
    expect(r).toEqual({ status: 'sealed', offerId: s.offerId });
    expect(await habitRow(m.habitId)).toMatchObject({ status: 'active', target: 2, cue: 'after work', active_from: '2027-01-06' });
    expect(await openOffer(m.habitId)).toBeUndefined();
  });

  it('the owner keeps one of their own values: back to the partner, who can seal it or suggest again', async () => {
    const m = await waiting();
    const s1 = await ok(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: m.offerId, ...terms(m.favour.id, { target: 2, cue: 'after work' }) }, MON);
    const s2 = await ok(m.a.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: s1.offerId, ...terms(m.favour.id, { target: 2 }) }, MON);
    expect(s2.status).toBe('sent');
    expect(await status(m.habitId)).toBe('waiting');
    const s3 = await ok(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: s2.offerId, ...terms(m.favour.id, { target: 1 }) }, MON);
    await ok(m.a.client, 'sealHabit', { habitId: m.habitId, offerId: s3.offerId }, MON);
    expect(await habitRow(m.habitId)).toMatchObject({ status: 'active', target: 1, cue: 'at noon' });
    const all = await rows(admin.from('habit_offers').select('status').eq('habit_id', m.habitId).order('sent_at'));
    expect(all.map((o) => o.status).sort()).toEqual(['accepted', 'answered', 'answered', 'answered']);
  });

  it('sending the offer back unchanged seals it', async () => {
    const m = await waiting();
    const r = await ok(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: m.offerId, ...terms(m.favour.id) }, MON);
    expect(r.status).toBe('sealed');
  });

  it('checks the line, the favour and what the caller saw', async () => {
    const m = await waiting();
    const send = (over: object) => refused(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: m.offerId, ...terms(m.favour.id, { target: 2 }), ...over }, MON);
    expect(await send({ note: 'x'.repeat(81) })).toEqual([400, 'invalid_input']);
    expect(await send({ favour: null })).toEqual([400, 'invalid_input']);
    expect(await send({ target: 8 })).toEqual([400, 'invalid_input']);
    expect(await send({ seenOfferId: null })).toEqual([409, 'changed']);
    expect(await send({ seenOfferId: crypto.randomUUID() })).toEqual([409, 'changed']);
  });
});

describe('the owner edits while the partner decides', () => {
  it('new wording makes a new offer, so the partner never seals words they did not see', async () => {
    const m = await waiting();
    await ok(m.a.client, 'updateHabit', { habitId: m.habitId, what: 'swim', cue: 'at six' }, WED);
    expect(await refused(m.b.client, 'sealHabit', { habitId: m.habitId, offerId: m.offerId }, WED)).toEqual([409, 'changed']);
    expect(await status(m.habitId)).toBe('waiting');
    const now = await openOffer(m.habitId);
    expect(now).toMatchObject({ cue: 'at six', target: 3, favour_id: m.favour.id });
    expect(Date.parse(now.sent_at)).toBe(Date.parse(MON)); // the 7 days don't start again
    await ok(m.b.client, 'sealHabit', { habitId: m.habitId, offerId: now.id }, WED);
    expect(await habitRow(m.habitId)).toMatchObject({ what: 'swim', cue: 'at six', status: 'active' });
  });

  it('the wording cannot change under a suggestion the partner already sealed', async () => {
    const m = await waiting();
    await ok(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: m.offerId, ...terms(m.favour.id, { target: 2 }) }, MON);
    expect(await refused(m.a.client, 'updateHabit', { habitId: m.habitId, what: 'swim' }, MON)).toEqual([400, 'invalid_input']);
    await ok(m.a.client, 'updateHabit', { habitId: m.habitId, reminderTime: '08:00' }, MON);
  });

  it('nor in a habit started alone, and an agreed one keeps the newest wording', async () => {
    const alone = await startedAlone();
    const first = await ok(alone.a.client, 'sendHabitOffer', { habitId: alone.habitId, seenOfferId: null, target: 3, cue: 'at noon', favour: TEA }, MON);
    await ok(alone.b.client, 'sendHabitOffer', { habitId: alone.habitId, seenOfferId: first.offerId, target: 2, cue: 'at noon', favour: TEA }, MON);
    expect(await refused(alone.a.client, 'updateHabit', { habitId: alone.habitId, what: 'watch TV' }, MON)).toEqual([400, 'invalid_input']);

    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b);
    await ok(m.b.client, 'sendHabitOffer', { habitId, seenOfferId: null, target: 2, cue: 'at noon', favour: TEA }, MON);
    expect(await refused(m.a.client, 'updateHabit', { habitId, cue: 'at six' }, MON)).toEqual([400, 'invalid_input']);
    await ok(m.a.client, 'updateHabit', { habitId, countsTowardDream: false }, MON);
  });

  it('sealing and withdrawing at the same moment: one wins', async () => {
    const m = await waiting();
    const [seal, end] = await Promise.all([
      callApi(m.b.client, 'sealHabit', { habitId: m.habitId, offerId: m.offerId }, { now: MON }),
      callApi(m.a.client, 'endHabit', { habitId: m.habitId }, { now: MON }),
    ]);
    expect(end.status).toBe(200);
    const row = await habitRow(m.habitId);
    if (seal.status === 200) expect(row).toMatchObject({ status: 'ended', sealed: true });
    else {
      expect([404, 409]).toContain(seal.status);
      expect(row).toBeUndefined();
    }
  });
});

describe('resting', () => {
  it('rests 7 days after the last answer, to the minute', async () => {
    const m = await waiting();
    await ok(m.a.client, 'sync', {}, '2027-01-11T08:59:00Z');
    expect(await status(m.habitId)).toBe('waiting');
    await ok(m.a.client, 'sync', {}, '2027-01-11T09:00:00Z');
    expect(await status(m.habitId)).toBe('resting');
    expect(await refused(m.b.client, 'sealHabit', { habitId: m.habitId, offerId: m.offerId }, '2027-01-11T09:00:00Z')).toEqual([409, 'changed']);
  });

  it('a suggestion starts the 7 days again', async () => {
    const m = await waiting();
    await ok(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: m.offerId, ...terms(m.favour.id, { target: 2 }) }, '2027-01-08T09:00:00Z');
    await ok(m.a.client, 'sync', {}, '2027-01-14T09:00:00Z');
    expect(await status(m.habitId)).toBe('waiting');
    await ok(m.a.client, 'sync', {}, '2027-01-15T09:00:00Z');
    expect(await status(m.habitId)).toBe('resting');
  });

  it('only the owner can wake it, and it needs one of the 3 places', async () => {
    const m = await waiting();
    const later = '2027-01-12T09:00:00Z';
    const again = { habitId: m.habitId, seenOfferId: null, ...terms(m.favour.id) };
    expect(await refused(m.b.client, 'sendHabitOffer', again, later)).toEqual([403, 'not_your_habit']);
    for (let i = 0; i < 3; i++) await makeHabit(m.a, { favour: TEA }, later);
    expect(await refused(m.a.client, 'sendHabitOffer', again, later)).toEqual([400, 'limit_exceeded']);
    const extra = (await rows(admin.from('habits').select('id').eq('couple_id', m.coupleId).eq('status', 'waiting')))[0];
    await ok(m.a.client, 'endHabit', { habitId: extra.id }, later);
    expect((await ok(m.a.client, 'sendHabitOffer', again, later)).status).toBe('sent');
    expect(await status(m.habitId)).toBe('waiting');
  });
});

describe('changing an agreed habit', () => {
  it('a new target needs the partner and applies from the next week', async () => {
    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b);
    const { favour_id } = await habitRow(habitId);
    const s = await ok(m.a.client, 'sendHabitOffer', { habitId, seenOfferId: null, ...terms(favour_id, { target: 5 }) }, MON);
    expect(s.status).toBe('sent');
    expect(await habitRow(habitId)).toMatchObject({ status: 'active', target: 3 });
    await ok(m.b.client, 'sealHabit', { habitId, offerId: s.offerId }, WED);
    await ok(m.a.client, 'sync', {}, NEXT_MON);
    expect((await snapshots(habitId)).map((x) => [x.week, x.target])).toEqual([['2027-01-04', 3], ['2027-01-11', 5]]);
  });

  it('without an answer the habit goes on as it was, and the offer stays open', async () => {
    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b);
    const { favour_id } = await habitRow(habitId);
    const s = await ok(m.a.client, 'sendHabitOffer', { habitId, seenOfferId: null, ...terms(favour_id, { target: 5 }) }, MON);
    await ok(m.a.client, 'sync', {}, '2027-02-03T09:00:00Z');
    expect(await habitRow(habitId)).toMatchObject({ status: 'active', target: 3 });
    expect((await openOffer(habitId)).id).toBe(s.offerId);
    // Going back to what is already agreed closes the question.
    const back = await ok(m.b.client, 'sendHabitOffer', { habitId, seenOfferId: s.offerId, ...terms(favour_id) }, '2027-02-03T09:00:00Z');
    expect(back.status).toBe('sealed');
    expect(await openOffer(habitId)).toBeUndefined();
    expect((await habitRow(habitId)).target).toBe(3);
  });

  it('wording and reminder change at once, by the owner only', async () => {
    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b);
    expect(await refused(m.b.client, 'updateHabit', { habitId, what: 'swim' }, MON)).toEqual([403, 'not_your_habit']);
    expect(await refused(m.b.client, 'endHabit', { habitId }, MON)).toEqual([403, 'not_your_habit']);
    await ok(m.a.client, 'updateHabit', { habitId, what: 'swim', identity: 'a swimmer', reminderTime: '07:15' }, MON);
    expect(await habitRow(habitId)).toMatchObject({ what: 'swim', identity: 'a swimmer', reminder_time: '07:15:00', cue: 'at noon', status: 'active' });
    await ok(m.a.client, 'updateHabit', { habitId, reminderTime: null }, MON);
    expect((await habitRow(habitId)).reminder_time).toBeNull();
    expect(await refused(m.a.client, 'updateHabit', { habitId, what: ' ' }, MON)).toEqual([400, 'invalid_input']);
  });

  it('counting toward the Dream: on from this week, off from the next', async () => {
    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b, { countsTowardDream: false });
    const counts = async () => (await snapshots(habitId)).map((s) => s.counts_toward_dream);
    expect(await counts()).toEqual([false]);
    await ok(m.a.client, 'updateHabit', { habitId, countsTowardDream: true }, WED);
    expect(await counts()).toEqual([true]);
    await ok(m.a.client, 'updateHabit', { habitId, countsTowardDream: false }, WED);
    expect(await counts()).toEqual([true]);
    await ok(m.a.client, 'sync', {}, NEXT_MON);
    expect(await counts()).toEqual([true, false]);
  });
});

describe('a habit started alone', () => {
  it('goes on after the partner joins: no rest, no favour, no counting', async () => {
    const m = await startedAlone();
    await ok(m.a.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: null, target: 3, cue: 'at noon', favour: TEA }, MON);
    const later = '2027-01-12T09:00:00Z';
    await ok(m.a.client, 'checkIn', { habitId: m.habitId }, later);
    expect(await habitRow(m.habitId)).toMatchObject({ status: 'active', sealed: false });
    for (const s of await snapshots(m.habitId)) expect(s).toMatchObject({ favour_id: null, counts_toward_dream: false });
  });

  it('once sealed: this week keeps its target without a favour, the next has both', async () => {
    const m = await startedAlone();
    await ok(m.a.client, 'checkIn', { habitId: m.habitId }, MON);
    const s = await ok(m.a.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: null, target: 7, cue: 'at noon', favour: TEA }, WED);
    await ok(m.b.client, 'sealHabit', { habitId: m.habitId, offerId: s.offerId }, WED);
    await ok(m.a.client, 'sync', {}, NEXT_MON);
    const { favour_id } = await habitRow(m.habitId);
    expect(favour_id).not.toBeNull();
    expect((await snapshots(m.habitId)).map((x) => [x.first_day, x.target, x.favour_id, x.counts_toward_dream])).toEqual([
      ['2027-01-04', 3, null, true],
      ['2027-01-11', 7, favour_id, true],
    ]);
    expect(await rows(admin.from('checkins').select('id').eq('habit_id', m.habitId))).toHaveLength(1);
  });

  it('the partner waits to be asked', async () => {
    const m = await startedAlone();
    expect(await refused(m.b.client, 'sendHabitOffer', { habitId: m.habitId, seenOfferId: null, target: 2, cue: 'at noon', favour: TEA }, MON))
      .toEqual([403, 'not_your_habit']);
  });

  it('while still alone, a new target needs nobody else and applies from the next week', async () => {
    const { a } = await makeSolo();
    const { habitId } = await makeHabit(a);
    const body = { habitId, seenOfferId: null, target: 5, cue: 'at six' };
    expect(await refused(a.client, 'sendHabitOffer', { ...body, favour: TEA }, MON)).toEqual([400, 'invalid_input']);
    expect(await ok(a.client, 'sendHabitOffer', body, MON)).toEqual({ status: 'sealed', offerId: null });
    await ok(a.client, 'sync', {}, NEXT_MON);
    expect((await snapshots(habitId)).map((s) => s.target)).toEqual([3, 5]);
    expect(await habitRow(habitId)).toMatchObject({ cue: 'at six', sealed: false });
  });
});

describe('ending', () => {
  it('an active habit settles this week as it was and is gone from the next', async () => {
    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b);
    await makeSealedHabit(m.b, m.a);
    await ok(m.a.client, 'endHabit', { habitId }, WED);
    expect(await habitRow(habitId)).toMatchObject({ status: 'ended', ended_on: '2027-01-06' });
    expect(await ok(m.a.client, 'checkIn', { habitId }, THU)).toMatchObject({ count: 1 });
    for (let i = 0; i < 3; i++) await makeHabit(m.a, { favour: TEA }, THU);
    await ok(m.a.client, 'sync', {}, NEXT_MON);
    expect((await snapshots(habitId)).map((s) => s.week)).toEqual(['2027-01-04']);
    expect(await weeksOf(m.coupleId)).toHaveLength(2);
    expect(await refused(m.a.client, 'updateHabit', { habitId, what: 'swim' }, NEXT_MON)).toEqual([404, 'not_found']);
  });

  it('a waiting or resting habit is simply gone', async () => {
    const m = await waiting();
    await ok(m.a.client, 'endHabit', { habitId: m.habitId }, MON);
    expect(await habitRow(m.habitId)).toBeUndefined();
    const n = await waiting();
    await ok(n.a.client, 'endHabit', { habitId: n.habitId }, '2027-01-20T09:00:00Z');
    expect(await habitRow(n.habitId)).toBeUndefined();
  });
});

describe('a favour taken off the menu', () => {
  it('stays for this week, is gone from the next, and cannot be sealed', async () => {
    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b);
    const { favour_id } = await habitRow(habitId);
    const h = await makeHabit(m.b, { favour: { id: favour_id } }, MON);
    await ok(m.b.client, 'removeFavour', { favourId: favour_id }, WED);
    expect(await refused(m.a.client, 'sealHabit', { habitId: h.habitId, offerId: h.offerId }, WED)).toEqual([409, 'favour_not_active']);
    await ok(m.a.client, 'sync', {}, NEXT_MON);
    expect((await snapshots(habitId)).map((s) => s.favour_id)).toEqual([favour_id, null]);
    // Agreeing on a new one brings it back from the week after.
    const s = await ok(m.a.client, 'sendHabitOffer', { habitId, seenOfferId: null, target: 3, cue: 'at noon', favour: { title: 'A long walk' } }, NEXT_MON);
    await ok(m.b.client, 'sealHabit', { habitId, offerId: s.offerId }, NEXT_MON);
    await ok(m.a.client, 'sync', {}, '2027-01-18T09:00:00Z');
    expect((await snapshots(habitId)).map((x) => !!x.favour_id)).toEqual([true, false, true]);
  });

  it('removed on Monday before anyone opened the app: the week that has begun keeps it', async () => {
    const m = await makeCouple();
    const habitId = await makeSealedHabit(m.a, m.b);
    const { favour_id } = await habitRow(habitId);
    await ok(m.b.client, 'removeFavour', { favourId: favour_id }, NEXT_MON);
    expect((await snapshots(habitId)).map((s) => s.favour_id)).toEqual([favour_id, favour_id]);
  });
});
