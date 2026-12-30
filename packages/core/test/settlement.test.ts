import { expect, it } from 'vitest';
import { settleWeek, type HabitWeek } from '../src/settlement';

const h = (habitId: string, userId: string, target: number, count: number, favourId: string | null, counts: boolean): HabitWeek =>
  ({ habitId, userId, target, count, favourId, counts });
const members = ['A', 'B'];

it('everyone kept everything: a good week, an empty jar', () => {
  const r = settleWeek({ members, habits: [h('a', 'A', 3, 3, 'f1', true), h('b', 'B', 2, 4, 'f2', true)] });
  expect(r.good).toBe(true);
  expect(r.jar).toEqual([]);
  expect(r.habits).toEqual([
    { habitId: 'a', userId: 'A', target: 3, count: 3, kept: true },
    { habitId: 'b', userId: 'B', target: 2, count: 4, kept: true },
  ]);
});
it('two slipped habits owe two favours', () => {
  const r = settleWeek({ members, habits: [h('a1', 'A', 3, 2, 'f1', true), h('a2', 'A', 2, 0, 'f2', false), h('b1', 'B', 1, 1, 'f3', true)] });
  expect(r.jar).toEqual([
    { habitId: 'a1', favourId: 'f1', owedBy: 'A', owedTo: 'B' },
    { habitId: 'a2', favourId: 'f2', owedBy: 'A', owedTo: 'B' },
  ]);
  expect(r.good).toBe(false);
});
it('a slipped habit that does not count owes its favour but the week is good', () => {
  const r = settleWeek({ members, habits: [h('a1', 'A', 3, 3, 'f1', true), h('a2', 'A', 2, 0, 'f2', false), h('b1', 'B', 1, 1, 'f3', true)] });
  expect(r.jar).toHaveLength(1);
  expect(r.good).toBe(true);
});
it('extra check-ins on one habit never cover another', () => {
  const r = settleWeek({ members, habits: [h('a1', 'A', 3, 7, 'f1', true), h('a2', 'A', 3, 2, 'f2', true), h('b1', 'B', 1, 1, 'f3', true)] });
  expect(r.habits.map((x) => x.kept)).toEqual([true, false, true]);
  expect(r.good).toBe(false);
});
it('a partner with no counting habit: not good', () => {
  const r = settleWeek({ members, habits: [h('a', 'A', 1, 1, 'f1', true), h('b', 'B', 1, 1, 'f2', false)] });
  expect(r.good).toBe(false);
  expect(settleWeek({ members, habits: [] }).good).toBe(false);
});
it('a slipped habit without a favour owes nothing', () => {
  const r = settleWeek({ members, habits: [h('a', 'A', 2, 1, null, true)] });
  expect(r.jar).toEqual([]);
  expect(r.habits[0]?.kept).toBe(false);
});
it('one member: no jar, never good, kept is still worked out', () => {
  const r = settleWeek({ members: ['A'], habits: [h('a1', 'A', 1, 1, 'f1', true), h('a2', 'A', 2, 1, 'f2', true)] });
  expect(r.jar).toEqual([]);
  expect(r.good).toBe(false);
  expect(r.habits.map((x) => x.kept)).toEqual([true, false]);
});
it('two people, six slipped habits: six jar entries', () => {
  const r = settleWeek({ members, habits: ['A', 'B'].flatMap((u) => [1, 2, 3].map((n) => h(`${u}${n}`, u, 2, 1, `f${n}`, true))) });
  expect(r.jar).toHaveLength(6);
  expect(r.jar.filter((j) => j.owedBy === 'B').every((j) => j.owedTo === 'A')).toBe(true);
});
