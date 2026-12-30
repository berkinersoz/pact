import { expect, it } from 'vitest';
import { earliestArrival, STEPS_DEFAULT, STEPS_MAX, STEPS_MIN, stepsChangeAllowed, validateDream } from '../src/dream';

it('a Dream has a name and 4 to 12 steps', () => {
  expect([STEPS_MIN, STEPS_MAX, STEPS_DEFAULT]).toEqual([4, 12, 8]);
  expect([3, 4, 12, 13, 4.5].map((n) => validateDream('Lisbon', n))).toEqual(['bad_steps', null, null, 'bad_steps', 'bad_steps']);
  expect(validateDream('x'.repeat(60), 8)).toBeNull();
  expect(validateDream('x'.repeat(61), 8)).toBe('bad_name');
  expect(validateDream('  ', 8)).toBe('bad_name');
});
it('the number of steps can change but stays above the steps already taken', () => {
  expect(stepsChangeAllowed(6, 5)).toBe(true);
  expect(stepsChangeAllowed(5, 5)).toBe(false);
  expect(stepsChangeAllowed(3, 0)).toBe(false);
});
it('earliest arrival: this week can still count', () => {
  expect(earliestArrival({ steps: 8, taken: 2, currentWeekStart: '2026-12-28' })).toBe('2027-02-07');
  expect(earliestArrival({ steps: 4, taken: 3, currentWeekStart: '2026-12-28' })).toBe('2027-01-03');
});
