import { asks, dayAt, doneLine, habitName, habitState, lastOpenWeek, myHabits, openDays, placesLeft, weekStrip } from '../src/habitView';
import type { HabitWorld } from '../src/useHabitWorld';
import { checkinRow, coupleRow, favourRow, habitOfferRow, habitRow, habitWeekRow, ME, memberRow, SAM, weekRow } from '../test-rows';

const today = '2026-12-31'; // a Thursday, in the week of Monday the 28th
const sam = memberRow({ user_id: SAM, display_name: 'Sam' });
const world = (o: Partial<HabitWorld> = {}): HabitWorld => ({
  userId: ME, today, couple: coupleRow(), members: [memberRow(), sam], partner: sam, dreams: [], offers: [], favours: [favourRow()],
  weeks: [weekRow()], habits: [habitRow()], habitWeeks: [habitWeekRow()], checkins: [], feelings: [], habitOffers: [], ...o,
});
const alone = { partner: null, members: [memberRow()] };
const unsealed = habitRow({ sealed: false, favour_id: null });
const waiting = habitRow({ id: 'w', status: 'waiting', sealed: false, active_from: null });
const offer = habitOfferRow();
const theirs = habitOfferRow({ from_user: SAM });

test('a name is the first blank with a capital', () => expect(habitName({ what: 'read 10 pages' })).toBe('Read 10 pages'));

describe('habitState', () => {
  test.each([
    ['sealed', habitRow(), {}],
    ['sealed', habitRow(), { habitOffers: [theirs] }],
    ['alone', unsealed, alone],
    ['unshown', unsealed, {}],
    ['asking', unsealed, { habitOffers: [offer] }],
    ['asking', unsealed, { habitOffers: [theirs] }],
    ['waiting', { ...waiting, id: 'h1' }, { habitOffers: [offer] }],
    ['idea', { ...waiting, id: 'h1' }, { habitOffers: [{ ...offer, status: 'answered' as const }, theirs] }],
    ['resting', habitRow({ status: 'resting', sealed: false }), {}],
  ] as const)('%s', (state, habit, o) => expect(habitState(habit, world(o as Partial<HabitWorld>))).toBe(state));
});

describe('myHabits', () => {
  const only = (o: Partial<HabitWorld>, on?: string) => myHabits(world(o), on)[0]!;
  test('counts this week from the first day, and stops at the target', () => {
    const checkins = ['2026-12-27', '2026-12-28', '2026-12-31'].map((d) => checkinRow(d));
    expect(only({ checkins })).toMatchObject({ count: 2, target: 3, doneToday: true, extra: 0, checkinId: 'k-h1-2026-12-31' });
    const four = ['28', '29', '30', '31'].map((d) => checkinRow(`2026-12-${d}`));
    expect(only({ checkins: four })).toMatchObject({ count: 3, extra: 1 });
    expect(only({ checkins: four.slice(0, 1) })).toMatchObject({ count: 1, doneToday: false });
    expect(only({ checkins: [checkinRow('2026-12-28', { habit_id: 'other' })] })).toMatchObject({ count: 0 });
  });
  test('a week with a lowered target says so', () => {
    expect(only({ habitWeeks: [habitWeekRow({ target: 2, first_day: '2027-01-02' })], today: '2027-01-02' })).toMatchObject({ target: 2, note: 'Short first week' });
    // Three were asked for and all of them fit; the promise only became four later.
    expect(only({ habits: [habitRow({ target: 4 })], habitWeeks: [habitWeekRow({ target: 3, first_day: '2026-12-30' })] })).not.toHaveProperty('note');
    expect(only({}).note).toBeUndefined();
  });
  test('a photo belongs to its day', () => {
    expect(only({ checkins: [checkinRow(today, { photo_path: 'a/b.jpg' })] }).photoPath).toBe('a/b.jpg');
  });
  test('one that begins later can’t be done yet', () => {
    const v = only({ ...alone, habits: [habitRow({ sealed: false, active_from: '2027-01-01' })], habitWeeks: [habitWeekRow({ first_day: '2027-01-01' })] });
    expect(v).toMatchObject({ startsOn: '2027-01-01', waiting: { line: 'Starts tomorrow' } });
    expect(only({ habits: [habitRow()], habitWeeks: [habitWeekRow({ first_day: '2026-12-30' })] }, '2026-12-29').startsOn).toBe('2026-12-30');
  });
  test('between two weeks it waits for the next one', () => {
    const v = only({ weeks: [weekRow({ status: 'final', week_start: '2026-12-25' })], habitWeeks: [] });
    expect(v).toMatchObject({ startsOn: '2027-01-04', waiting: { line: 'Next week starts on Monday' } });
  });
  test('a week the server hasn’t opened yet doesn’t hold anyone back', () => {
    const v = only({ weeks: [weekRow({ status: 'final', week_start: '2026-12-21' })], habitWeeks: [] });
    expect(v.waiting).toBeUndefined();
    expect(v.startsOn).toBeUndefined();
  });
  test('unsealed ones say whose half is there', () => {
    expect(only({ ...alone, habits: [unsealed] })).toMatchObject({ state: 'alone', half: 'Your half is sealed' });
    expect(only({ habits: [unsealed], habitOffers: [offer] })).toMatchObject({ half: "Waiting for Sam's half" });
    expect(only({ habits: [unsealed], habitOffers: [theirs] })).toMatchObject({ half: 'Sam has an idea' });
    expect(only({ habits: [{ ...waiting, id: 'h1' }], habitOffers: [offer] }).waiting).toEqual({ line: "Waiting for Sam's half", detail: 'It starts when Sam seals it', action: 'Take it back' });
    expect(only({ habits: [{ ...waiting, id: 'h1' }], habitOffers: [theirs] }).waiting).toEqual({ line: 'Sam has an idea', detail: 'It starts when you both agree' });
    expect(only({}).half).toBeUndefined();
  });
  test('yours only: running, then waiting, then resting', () => {
    const habits = [
      habitRow({ id: 'r', status: 'resting', sealed: false }), habitRow({ id: 'w', status: 'waiting', sealed: false }), habitRow({ id: 'a' }),
      habitRow({ id: 's', user_id: SAM }), habitRow({ id: 'e', status: 'ended' }), habitRow({ id: 'gone', status: 'ended' }),
    ];
    const list = myHabits(world({ habits, habitWeeks: [habitWeekRow({ habit_id: 'a' }), habitWeekRow({ habit_id: 'e' })] }));
    expect(list.map((h) => h.id)).toEqual(['a', 'e', 'w', 'r']);
    expect(list[1]!.note).toBe('Ends with this week');
  });
  test('an earlier week shows what ran in it', () => {
    const w = world({
      today: '2027-01-04', weeks: [weekRow({ id: 'w2', week_start: '2027-01-04' }), weekRow()],
      habits: [habitRow(), habitRow({ id: 'new' }), waiting], habitWeeks: [habitWeekRow(), habitWeekRow({ week_id: 'w2' }), habitWeekRow({ week_id: 'w2', habit_id: 'new' })],
      checkins: [checkinRow('2027-01-03')],
    });
    expect(myHabits(w, '2027-01-03')).toMatchObject([{ id: 'h1', count: 1, doneToday: true }]);
  });
});

describe('asks', () => {
  const hers = habitRow({ id: 'h2', user_id: SAM, status: 'waiting', sealed: false });
  const kinds = (o: Partial<HabitWorld>) => asks(world(o)).map((a) => [a.kind, a.offer.id, a.mine?.id ?? null]);
  test('a promise, an answer to yours, a change of one you both sealed', () => {
    expect(kinds({ habits: [hers], habitOffers: [habitOfferRow({ habit_id: 'h2', from_user: SAM })] })).toEqual([['seal', 'x1', null]]);
    expect(kinds({ habits: [{ ...waiting, id: 'h1' }], habitOffers: [{ ...theirs, id: 'x2', sent_at: '2026-12-03T10:00:00Z' }, { ...offer, status: 'answered' }] })).toEqual([['reply', 'x2', 'x1']]);
    expect(kinds({ habits: [habitRow({ id: 'h2', user_id: SAM })], habitOffers: [habitOfferRow({ habit_id: 'h2', from_user: SAM })] })).toEqual([['change', 'x1', null]]);
  });
  test('what you sent in an earlier round is no part of this one', () => {
    const habitOffers = [
      habitOfferRow({ id: 'x3', from_user: SAM, sent_at: '2026-12-09T10:00:00Z' }), habitOfferRow({ id: 'x2', from_user: SAM, status: 'accepted', sent_at: '2026-12-05T10:00:00Z' }),
      habitOfferRow({ id: 'x1', status: 'answered' }),
    ];
    expect(kinds({ habitOffers })).toEqual([['change', 'x3', null]]);
  });
  test('yours never ask you, and the oldest comes first', () => {
    const at = (id: string, sent_at: string) => habitOfferRow({ id, habit_id: id, from_user: SAM, sent_at });
    expect(kinds({
      habits: [habitRow(), habitRow({ id: 'b', user_id: SAM }), habitRow({ id: 'a', user_id: SAM })],
      habitOffers: [offer, at('b', '2026-12-09T10:00:00Z'), at('a', '2026-12-08T10:00:00Z')],
    }).map((k) => k[1])).toEqual(['a', 'b']);
  });
});

test('waiting takes one of the three places, resting and ended don’t', () => {
  const habits = [habitRow(), waiting, habitRow({ status: 'resting' }), habitRow({ status: 'ended' }), habitRow({ user_id: SAM })];
  expect(placesLeft(world({ habits }))).toBe(1);
});

describe('days', () => {
  test('the strip is the week around today, open up to today', () => {
    const strip = weekStrip(world());
    expect(strip.map((d) => d.day)).toEqual([28, 29, 30, 31, 1, 2, 3]);
    expect(strip[3]).toEqual({ date: today, day: 31, name: 'Today', today: true, canOpen: true });
    expect(strip.map((d) => d.canOpen)).toEqual([true, true, true, true, false, false, false]);
    expect(strip[0]!.name).toBe('Mon');
    expect(weekStrip(world({ weeks: [], habits: [] })).map((d) => d.canOpen)).not.toContain(true);
  });
  test('last week stays open until it is settled', () => {
    const now = weekRow({ id: 'w2', week_start: '2027-01-04' });
    const w = world({ today: '2027-01-04', weeks: [now, weekRow()] });
    expect(openDays(w)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04']);
    expect(lastOpenWeek(w, new Date('2027-01-04T11:59:00Z'))?.id).toBe('w1');
    expect(lastOpenWeek(w, new Date('2027-01-04T12:00:00Z'))).toBeNull();
    expect(lastOpenWeek({ ...w, habitWeeks: [] }, new Date('2027-01-04T08:00:00Z'))).toBeNull();
    expect(openDays(world({ today: '2027-01-04', weeks: [now, weekRow({ status: 'final' })] }))).toEqual(['2027-01-04']);
  });
  test('a deadline in words, with the city when the phone is elsewhere', () => {
    expect(dayAt('2027-01-04T12:00:00Z', 'Europe/London', 'Europe/London')).toBe('Monday at 12:00');
    expect(dayAt('2027-01-04T12:00:00Z', 'Europe/London', 'Europe/Istanbul')).toBe('Monday at 12:00 in London');
  });
});

test('what is left to do', () => {
  expect([[1, 3], [2, 3], [3, 3], [4, 3], [1, 7]].map(([c, t]) => doneLine(c!, t!)))
    .toEqual(['Two more to go', 'One more to go', 'Your week is kept', 'Your week is kept', 'Six more to go']);
});
