import { arrival, dreamStage, nextStep, receipts, takenSteps } from '../src/dreamView';
import { checkinRow, coupleRow, dreamRow, feelingRow, habitRow, habitWeekRow, ME, offerRow, SAM, weekRow } from '../test-rows';

const step = (n: number, start: string, o = {}) =>
  weekRow({ id: `s${n}`, week_start: start, status: 'final', good: true, dream_id: 'd1', step_number: n, ...o });

describe('dreamStage', () => {
  const stage = (dreams: ReturnType<typeof dreamRow>[], offers: ReturnType<typeof offerRow>[] = [], weeks = [weekRow()]) =>
    dreamStage({ dreams, offers, weeks }, ME);
  const waiting = dreamRow({ status: 'waiting', started_on: null });
  const saved = dreamRow({ status: 'saved', started_on: null });

  test('nothing yet, or only Dreams that are over', () => {
    expect(stage([])).toEqual({ kind: 'none' });
    expect(stage([dreamRow({ status: 'arrived' }), dreamRow({ status: 'stopped' })])).toEqual({ kind: 'none' });
  });
  test('saved', () => expect(stage([saved])).toEqual({ kind: 'saved', dream: saved }));
  test('your version is with your partner', () => {
    const offer = offerRow();
    expect(stage([waiting], [offer])).toEqual({ kind: 'waiting', dream: waiting, offer, mine: null });
  });
  test('your partner asks', () => {
    const offer = offerRow({ from_user: SAM });
    expect(stage([waiting], [offer])).toEqual({ kind: 'asked', dream: waiting, offer, mine: null });
  });
  test('your partner answered yours', () => {
    const mine = offerRow({ id: 'o2', status: 'answered', sent_at: '2026-12-02T10:00:00Z' });
    const older = offerRow({ id: 'o1', status: 'answered', steps: 4 });
    const offer = offerRow({ id: 'o3', from_user: SAM, sent_at: '2026-12-03T10:00:00Z' });
    expect(stage([waiting], [offer, older, mine])).toEqual({ kind: 'reply', dream: waiting, offer, mine });
  });
  test('a version you took back isn’t yours to compare any more', () => {
    const offer = offerRow({ id: 'o3', from_user: SAM });
    expect(stage([waiting], [offerRow({ status: 'withdrawn' }), offer])).toMatchObject({ kind: 'asked', mine: null });
  });
  test('on the way, with a suggestion about it', () => {
    const offer = offerRow({ from_user: SAM, steps: 10 });
    expect(stage([saved, dreamRow({ id: 'd2' })].map((d) => ({ ...d })), [{ ...offer, dream_id: 'd2' }]))
      .toMatchObject({ kind: 'active', dream: { id: 'd2' }, taken: 0, offer: { steps: 10 } });
    expect(stage([dreamRow()], [{ ...offer, status: 'accepted' }])).toMatchObject({ kind: 'active', offer: null });
  });
});

test('steps come from the final weeks of this Dream only', () => {
  const weeks = [step(1, '2026-12-14'), step(2, '2026-12-21'), step(5, '2026-12-07', { dream_id: 'old' }),
    weekRow({ id: 'slow', status: 'final', good: false, dream_id: 'd1' }), weekRow()];
  expect(takenSteps(weeks, 'd1')).toBe(2);
  expect(takenSteps(weeks, 'd3')).toBe(0);
});

describe('nextStep', () => {
  const today = '2026-12-31';
  const rows = (o: Partial<Parameters<typeof nextStep>[0]> = {}) =>
    ({ habits: [habitRow()], weeks: [weekRow()], habitWeeks: [habitWeekRow()], checkins: [], ...o });

  test('your habits and your partner’s, each against its target', () => {
    const r = nextStep(rows({
      habits: [habitRow(), habitRow({ id: 'h2', user_id: SAM, what: 'read' })],
      habitWeeks: [habitWeekRow(), habitWeekRow({ habit_id: 'h2', user_id: SAM, target: 5 })],
      checkins: [checkinRow('2026-12-28'), checkinRow('2026-12-30', { habit_id: 'h2', user_id: SAM })],
    }), ME, today);
    expect(r).toEqual({
      you: [{ habitId: 'h1', name: 'go for a run', count: 1, target: 3 }],
      partner: [{ habitId: 'h2', name: 'read', count: 1, target: 5 }],
    });
  });
  test('more than the target shows as the target', () => {
    const checkins = ['28', '29', '30', '31'].map((d) => checkinRow(`2026-12-${d}`));
    expect(nextStep(rows({ checkins }), ME, today).you[0]).toMatchObject({ count: 3, target: 3 });
  });
  test('last week, still open, isn’t mixed with this one', () => {
    const r = nextStep(rows({
      weeks: [weekRow(), weekRow({ id: 'w0', week_start: '2026-12-21' })],
      habitWeeks: [habitWeekRow(), habitWeekRow({ week_id: 'w0', target: 2 })],
      checkins: [checkinRow('2026-12-27'), checkinRow('2026-12-29')],
    }), ME, today);
    expect(r.you).toEqual([expect.objectContaining({ count: 1, target: 3 })]);
  });
  test('without a week yet it shows 0; after settling, the next week starts at 0', () => {
    expect(nextStep(rows({ weeks: [], habitWeeks: [] }), ME, today).you).toEqual([expect.objectContaining({ count: 0, target: 3 })]);
    const settled = rows({ weeks: [weekRow({ status: 'final' })], habitWeeks: [habitWeekRow({ target: 2 })], checkins: [checkinRow('2026-12-29')] });
    expect(nextStep(settled, ME, today).you).toEqual([expect.objectContaining({ count: 0, target: 3 })]);
  });
  test('only what counts this week: not switched off, waiting or resting habits', () => {
    const habits = [
      habitRow({ counts_toward_dream: false }), // off from next week; still counts in this one
      habitRow({ id: 'h2', counts_toward_dream: false }), habitRow({ id: 'h3', status: 'waiting' }), habitRow({ id: 'h4', status: 'resting' }),
    ];
    const habitWeeks = [habitWeekRow(), habitWeekRow({ habit_id: 'h2', counts_toward_dream: false })];
    expect(nextStep(rows({ habits, habitWeeks }), ME, today).you.map((h) => h.habitId)).toEqual(['h1']);
  });
});

test('receipts: newest first, both counts, and the best moment you wrote', () => {
  const habitWeeks = [
    habitWeekRow({ week_id: 's1', count: 5, target: 3 }), habitWeekRow({ week_id: 's1', habit_id: 'h9', count: 4, target: 4 }),
    habitWeekRow({ week_id: 's1', habit_id: 'h8', counts_toward_dream: false, count: 0, target: 6 }),
    habitWeekRow({ week_id: 's1', habit_id: 'h2', user_id: SAM, count: 2, target: 2 }),
  ];
  const feelings = [feelingRow({ week_id: 's1', user_id: SAM, best_moment: 'Soup' }), feelingRow({ week_id: 's1', best_moment: 'The long run' })];
  const r = receipts({ weeks: [step(1, '2026-12-14'), step(2, '2026-12-21')], habitWeeks, feelings }, 'd1', ME);
  expect(r.map((x) => x.step)).toEqual([2, 1]);
  expect(r[1]).toEqual({ step: 1, weekStart: '2026-12-14', you: '7 of 7', partner: '2 of 2', best: 'The long run' });
  expect(r[0]!.best).toBeUndefined();
});

describe('arrival', () => {
  const dream = { steps: 8, taken: 2 };
  test('as on the board', () => expect(arrival(coupleRow(), [weekRow()], dream, '2026-12-31')).toBe('2027-02-07'));
  test('the week that is settled already doesn’t count twice', () =>
    expect(arrival(coupleRow(), [weekRow({ status: 'final' })], dream, '2027-01-03')).toBe('2027-02-14'));
  test('no week yet', () => expect(arrival(coupleRow(), [], { steps: 4, taken: 0 }, '2026-12-31')).toBe('2027-01-24'));
  test('last week still open: it can bring a step too, if the Dream had begun', () => {
    const open = [weekRow({ week_start: '2026-12-21' })];
    expect(arrival(coupleRow(), open, { ...dream, started_on: '2026-12-01' }, '2026-12-28')).toBe('2027-01-31');
    expect(arrival(coupleRow(), open, { ...dream, started_on: '2026-12-28' }, '2026-12-28')).toBe('2027-02-07');
    expect(arrival(coupleRow(), open, dream, '2026-12-28')).toBe('2027-02-07');
    expect(arrival(coupleRow(), open, { steps: 8, taken: 7, started_on: '2026-12-01' }, '2026-12-28')).toBe('2026-12-27');
  });
  test('a new settle-up day: this week keeps its end, the ones after it take the new day', () => {
    const wednesday = coupleRow({ settle_weekday: 3 });
    expect(arrival(wednesday, [weekRow()], dream, '2026-12-31')).toBe('2027-02-10');
    expect(arrival(wednesday, [weekRow()], { steps: 8, taken: 7 }, '2026-12-31')).toBe('2027-01-03');
  });
  test('between two weeks, after the settle-up day changed, it counts from the next one', () => {
    // The last week ended on Sunday Jan 3. Settle-up is now on Friday, so the next one is Jan 9 to 15.
    expect(arrival(coupleRow({ settle_weekday: 5 }), [weekRow({ status: 'final' })], { steps: 5, taken: 4 }, '2027-01-05')).toBe('2027-01-15');
  });
});
