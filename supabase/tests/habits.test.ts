import { describe, expect, it } from 'vitest';
import { admin, callApi, makeCouple, makeHabit, makeSolo, makeUser, menuFavour, MON, ok, refused, rows, snapshots, weeksOf } from './helpers';

const WED = '2027-01-06T12:00:00Z';
const THU = '2027-01-07T12:00:00Z';
const FRI = '2027-01-08T12:00:00Z';

/** A couple whose first partner has an agreed habit since Monday. */
async function coupleWithHabit(over: object = {}) {
  const m = await makeCouple();
  const favour = await menuFavour(m.coupleId);
  const [habit] = await rows(admin.from('habits').insert({
    couple_id: m.coupleId, user_id: m.a.id, what: 'run', cue: 'at noon', identity: 'a runner', target: 3,
    favour_id: favour.id, status: 'active', sealed: true, active_from: '2027-01-04', ...over,
  }).select('id'));
  await ok(m.a.client, 'sync', {}, MON);
  return { ...m, favour, habitId: habit.id as string };
}

describe('createHabit', () => {
  it('on your own: starts at once, this week at a lowered target, with nothing at stake', async () => {
    const { a } = await makeSolo();
    const h = await makeHabit(a, { target: 7, countsTowardDream: true, reminderTime: '19:30' }, WED);
    expect(h).toMatchObject({ status: 'active', offerId: null });
    expect(await snapshots(h.habitId)).toEqual([{
      week: '2027-01-04', first_day: '2027-01-06', target: 5, favour_id: null, counts_toward_dream: false, count: null, kept: null,
    }]);
    const [row] = await rows(admin.from('habits').select('*').eq('id', h.habitId));
    expect(row).toMatchObject({ status: 'active', sealed: false, active_from: '2027-01-06', target: 7, reminder_time: '19:30:00' });
  });

  it('on your own after the settle time: the week is over, so the habit starts tomorrow', async () => {
    const { a, coupleId } = await makeSolo();
    const h = await makeHabit(a, {}, '2027-01-10T19:00:00Z');
    expect(await weeksOf(coupleId)).toEqual([]);
    await ok(a.client, 'sync', {}, '2027-01-11T09:00:00Z');
    expect((await snapshots(h.habitId)).map((s) => [s.week, s.target])).toEqual([['2027-01-11', 3]]);
  });

  it('a favour is asked for in a couple and only there', async () => {
    const solo = await makeSolo();
    const base = { what: 'run', cue: 'at noon', identity: 'a runner', target: 3 };
    expect(await refused(solo.a.client, 'createHabit', { ...base, favour: { title: 'Tea in bed' } }, MON)).toEqual([400, 'invalid_input']);
    const { a } = await makeCouple();
    expect(await refused(a.client, 'createHabit', base, MON)).toEqual([400, 'invalid_input']);
  });

  it('in a couple: waits for the partner, with one open offer from the owner', async () => {
    const { a, coupleId } = await makeCouple();
    const favour = await menuFavour(coupleId);
    const h = await makeHabit(a, { favour: { id: favour.id } });
    expect(h.status).toBe('waiting');
    const offers = await rows(admin.from('habit_offers').select('*').eq('habit_id', h.habitId));
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ id: h.offerId, from_user: a.id, target: 3, cue: 'at noon', favour_id: favour.id, status: 'open' });
    expect(new Date(offers[0].sent_at).toISOString()).toBe('2027-01-04T09:00:00.000Z');
    expect(await snapshots(h.habitId)).toEqual([]);
    expect(await weeksOf(coupleId)).toEqual([]);
  });

  it("checks the texts, the target and whose favour it is", async () => {
    const { a } = await makeCouple();
    const other = await menuFavour((await makeCouple()).coupleId);
    const base = { what: 'run', cue: 'at noon', identity: 'a runner', target: 3, favour: { title: 'Tea in bed' } };
    for (const bad of [{ what: 'x'.repeat(41) }, { cue: '  ' }, { identity: '' }, { target: 0 }, { target: 8 }, { target: 2.5 }, { favour: { title: 'Pay me $20' } }]) {
      expect(await refused(a.client, 'createHabit', { ...base, ...bad }, MON), JSON.stringify(bad)).toEqual([400, 'invalid_input']);
    }
    expect(await refused(a.client, 'createHabit', { ...base, favour: { id: other.id } }, MON)).toEqual([404, 'not_found']);
  });

  it('three habits each at most, also when two are made at once', async () => {
    const { a, coupleId } = await makeSolo();
    await makeHabit(a);
    await makeHabit(a);
    const body = { what: 'read', cue: 'in bed', identity: 'a reader', target: 2 };
    const both = await Promise.all([1, 2].map(() => callApi(a.client, 'createHabit', body, { now: MON })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(both.find((r) => r.status === 400)!.body.code).toBe('limit_exceeded');
    expect(await refused(a.client, 'createHabit', body, MON)).toEqual([400, 'limit_exceeded']);
    expect(await rows(admin.from('habits').select('id').eq('couple_id', coupleId))).toHaveLength(3);
  });

  it('without a couple -> 403', async () => {
    const u = await makeUser();
    expect(await refused(u.client, 'createHabit', { what: 'run', cue: 'x', identity: 'x', target: 1 }, MON)).toEqual([403, 'not_in_couple']);
  });
});

describe('weeks', () => {
  it('habits carry over: the next week opens by itself, at the full target', async () => {
    const { a, coupleId } = await makeSolo();
    const h = await makeHabit(a, { target: 7 }, WED);
    await ok(a.client, 'sync', {}, '2027-01-11T09:00:00Z');
    await ok(a.client, 'sync', {}, '2027-01-11T09:00:00Z');
    expect((await snapshots(h.habitId)).map((s) => [s.week, s.first_day, s.target])).toEqual([
      ['2027-01-04', '2027-01-06', 5],
      ['2027-01-11', '2027-01-11', 7],
    ]);
    const w = await weeksOf(coupleId);
    expect(w).toHaveLength(2);
    expect(Date.parse(w[1]!.settle_opens_at)).toBe(Date.parse('2027-01-17T18:00:00Z'));
    expect(Date.parse(w[1]!.finalize_at)).toBe(Date.parse('2027-01-18T12:00:00Z'));
  });

  it('two syncs at the same moment open one week', async () => {
    const m = await coupleWithHabit();
    const at = '2027-01-11T09:00:00Z';
    await Promise.all([ok(m.a.client, 'sync', {}, at), ok(m.b.client, 'sync', {}, at), ok(m.a.client, 'sync', {}, at)]);
    expect((await weeksOf(m.coupleId)).map((w) => w.week_start)).toEqual(['2027-01-04', '2027-01-11']);
    expect(await snapshots(m.habitId)).toHaveLength(2);
  });

  it('no habits, no weeks', async () => {
    const { a, coupleId } = await makeCouple();
    await ok(a.client, 'sync', {}, MON);
    expect(await weeksOf(coupleId)).toEqual([]);
  });

  it('a new settle day applies from the next week', async () => {
    const m = await coupleWithHabit();
    await ok(m.b.client, 'setSettleSchedule', { weekday: 5, time: '20:30' }, WED);
    const [w1] = await weeksOf(m.coupleId);
    expect(Date.parse(w1!.settle_opens_at)).toBe(Date.parse('2027-01-10T18:00:00Z'));
    // Weeks never overlap: Mon 11 to Fri 15 belongs to no week.
    expect(await refused(m.a.client, 'checkIn', { habitId: m.habitId }, '2027-01-12T09:00:00Z')).toEqual([400, 'date_out_of_range']);
    await ok(m.a.client, 'sync', {}, '2027-01-16T09:00:00Z');
    const all = await weeksOf(m.coupleId);
    expect(all.map((w) => w.week_start)).toEqual(['2027-01-04', '2027-01-16']);
    expect(Date.parse(all[1]!.settle_opens_at)).toBe(Date.parse('2027-01-22T20:30:00Z'));
  });
});

describe('checkIn', () => {
  it('counts toward the week, for today or an earlier day', async () => {
    const m = await coupleWithHabit();
    expect(await ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU)).toMatchObject({ count: 1, target: 3 });
    expect(await ok(m.a.client, 'checkIn', { habitId: m.habitId, localDate: '2027-01-06' }, THU)).toMatchObject({ count: 2, target: 3 });
  });

  it('twice on the same day -> one row, both 200', async () => {
    const m = await coupleWithHabit();
    const r1 = await ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU);
    const r2 = await ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU);
    expect(r2).toEqual(r1);
    expect(r2.count).toBe(1);
  });

  it('simultaneous taps -> one row, all 200', async () => {
    const m = await coupleWithHabit();
    const rs = await Promise.all(Array.from({ length: 5 }, () => ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU)));
    expect(new Set(rs.map((r) => r.checkinId)).size).toBe(1);
    expect(await rows(admin.from('checkins').select('id').eq('habit_id', m.habitId))).toHaveLength(1);
  });

  it('a duplicate adds the photo when the check-in had none', async () => {
    const m = await coupleWithHabit();
    const path = `${m.coupleId}/${m.a.id}/p1.jpg`;
    const r = await ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU);
    await ok(m.a.client, 'checkIn', { habitId: m.habitId, photoPath: path }, THU);
    const [row] = await rows(admin.from('checkins').select('photo_path').eq('id', r.checkinId));
    expect(row.photo_path).toBe(path);
  });

  it('never before the first day, never in the future', async () => {
    const { a } = await makeSolo();
    const h = await makeHabit(a, {}, WED);
    for (const localDate of ['2027-01-05', '2027-01-08', '2027-01-11', '2026-12-31']) {
      expect(await refused(a.client, 'checkIn', { habitId: h.habitId, localDate }, THU), localDate).toEqual([400, 'date_out_of_range']);
    }
    await ok(a.client, 'checkIn', { habitId: h.habitId, localDate: '2027-01-06' }, THU);
  });

  it('a waiting habit -> 409 not_sealed', async () => {
    const { a } = await makeCouple();
    const h = await makeHabit(a, { favour: { title: 'Tea in bed' } });
    expect(await refused(a.client, 'checkIn', { habitId: h.habitId }, THU)).toEqual([409, 'not_sealed']);
  });

  it("the partner's habit -> 403, another couple's -> 404", async () => {
    const m = await coupleWithHabit();
    const other = await makeCouple();
    expect(await refused(m.b.client, 'checkIn', { habitId: m.habitId }, THU)).toEqual([403, 'not_your_habit']);
    expect(await refused(other.a.client, 'checkIn', { habitId: m.habitId }, THU)).toEqual([404, 'not_found']);
  });

  it('Monday morning, last week not final yet: each day goes to its own week', async () => {
    const m = await coupleWithHabit();
    const now = '2027-01-11T09:00:00Z';
    expect(await ok(m.a.client, 'checkIn', { habitId: m.habitId, localDate: '2027-01-10' }, now)).toMatchObject({ count: 1 });
    expect(await ok(m.a.client, 'checkIn', { habitId: m.habitId }, now)).toMatchObject({ count: 1 });
    expect((await weeksOf(m.coupleId)).map((w) => w.revision)).toEqual([1, 1]);
  });

  it('a couple: last week closes 18 hours after settle-up opens', async () => {
    const m = await coupleWithHabit();
    const c = await ok(m.a.client, 'checkIn', { habitId: m.habitId, localDate: '2027-01-10' }, '2027-01-11T11:59:00Z');
    const late = '2027-01-11T12:00:00Z';
    expect(await refused(m.a.client, 'checkIn', { habitId: m.habitId, localDate: '2027-01-09' }, late)).toEqual([409, 'week_finalized']);
    expect(await refused(m.a.client, 'undoCheckIn', { checkinId: c.checkinId }, late)).toEqual([409, 'week_finalized']);
    expect(await rows(admin.from('checkins').select('id').eq('habit_id', m.habitId))).toHaveLength(1);
  });

  it('on your own: the week closes at the settle time', async () => {
    const { a } = await makeSolo();
    const h = await makeHabit(a);
    const c = await ok(a.client, 'checkIn', { habitId: h.habitId }, '2027-01-10T17:59:00Z');
    const late = '2027-01-10T18:00:00Z';
    expect(await refused(a.client, 'checkIn', { habitId: h.habitId, localDate: '2027-01-09' }, late)).toEqual([409, 'week_finalized']);
    expect(await refused(a.client, 'undoCheckIn', { checkinId: c.checkinId }, late)).toEqual([409, 'week_finalized']);
  });

  it("a photo must be in the caller's own folder", async () => {
    const m = await coupleWithHabit();
    const bad = [
      `${crypto.randomUUID()}/${m.a.id}/x.jpg`,
      `${m.coupleId}/${m.b.id}/x.jpg`,
      `${m.coupleId}/${m.a.id}/../x.jpg`,
      `${m.coupleId}/${m.a.id}/`,
      `${m.coupleId}/${m.a.id}x/y.jpg`,
    ];
    for (const photoPath of bad) {
      expect(await refused(m.a.client, 'checkIn', { habitId: m.habitId, photoPath }, THU), photoPath).toEqual([400, 'invalid_input']);
    }
  });

  it('days follow the couple timezone', async () => {
    const { a } = await makeSolo({ timezone: 'America/New_York' });
    const h = await makeHabit(a, {}, '2027-01-05T03:30:00Z'); // still Monday the 4th in New York
    expect((await snapshots(h.habitId))[0]!.first_day).toBe('2027-01-04');
    await ok(a.client, 'checkIn', { habitId: h.habitId }, '2027-01-07T04:59:00Z');
    const [c] = await rows(admin.from('checkins').select('local_date').eq('habit_id', h.habitId));
    expect(c.local_date).toBe('2027-01-06');
  });
});

describe('undoCheckIn', () => {
  it('removes it and the count drops', async () => {
    const m = await coupleWithHabit();
    await ok(m.a.client, 'checkIn', { habitId: m.habitId, localDate: '2027-01-06' }, THU);
    const c = await ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU);
    expect(await ok(m.a.client, 'undoCheckIn', { checkinId: c.checkinId }, THU)).toEqual({ count: 1 });
    expect((await weeksOf(m.coupleId))[0]!.revision).toBe(3);
  });

  it("the partner's check-in -> 403, an unknown one -> 404", async () => {
    const m = await coupleWithHabit();
    const c = await ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU);
    expect(await refused(m.b.client, 'undoCheckIn', { checkinId: c.checkinId }, THU)).toEqual([403, 'not_your_habit']);
    expect(await refused(m.a.client, 'undoCheckIn', { checkinId: crypto.randomUUID() }, THU)).toEqual([404, 'not_found']);
  });

  it('deletes the stored photo', async () => {
    const m = await coupleWithHabit();
    const path = `${m.coupleId}/${m.a.id}/${crypto.randomUUID()}.jpg`;
    const up = await admin.storage.from('proofs').upload(path, new Blob(['x'], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
    expect(up.error).toBeNull();
    const c = await ok(m.a.client, 'checkIn', { habitId: m.habitId, photoPath: path }, THU);
    await ok(m.a.client, 'undoCheckIn', { checkinId: c.checkinId }, THU);
    expect((await admin.storage.from('proofs').download(path)).error).not.toBeNull();
  });
});

describe('react', () => {
  it('the partner reacts; a second reaction replaces the first; never on your own check-in', async () => {
    const m = await coupleWithHabit();
    const { checkinId } = await ok(m.a.client, 'checkIn', { habitId: m.habitId }, THU);
    await ok(m.b.client, 'react', { checkinId, emoji: '🔥' }, FRI);
    await ok(m.b.client, 'react', { checkinId, emoji: '💪' }, FRI);
    expect(await rows(admin.from('reactions').select('emoji, user_id').eq('checkin_id', checkinId))).toEqual([{ emoji: '💪', user_id: m.b.id }]);
    expect(await refused(m.a.client, 'react', { checkinId, emoji: '🔥' }, FRI)).toEqual([403, 'not_your_habit']);
    expect(await refused(m.b.client, 'react', { checkinId, emoji: '💩' }, FRI)).toEqual([400, 'invalid_input']);
    const other = await makeCouple();
    expect(await refused(other.b.client, 'react', { checkinId, emoji: '🔥' }, FRI)).toEqual([404, 'not_found']);
  });
});
