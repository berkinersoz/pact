import { expect, test } from 'vitest';
import {
  checkinDateAllowed,
  daysLeftInWeek,
  setupWeekOptions,
  validateHabits,
} from '../src/rules';

test('free tier allows 1 habit, premium 3', () => {
  const o = { weekStart: '2027-01-04', activationDate: '2027-01-03' };
  const h = { title: 'Gym', targetPerWeek: 3 };
  expect(validateHabits([h, h], { ...o, isPremium: false })).toBe('limit_exceeded');
  expect(validateHabits([h, h, h], { ...o, isPremium: true })).toBeNull();
  expect(validateHabits([h, h, h, h], { ...o, isPremium: true })).toBe('limit_exceeded');
  expect(validateHabits([], { ...o, isPremium: true })).toBe('too_few_habits');
});
test('title is trimmed 1..40 chars, target integer 1..7', () => {
  const o = { isPremium: true, weekStart: '2027-01-04', activationDate: '2027-01-03' };
  expect(validateHabits([{ title: '   ', targetPerWeek: 1 }], o)).toBe('bad_title');
  expect(validateHabits([{ title: 'x'.repeat(41), targetPerWeek: 1 }], o)).toBe('bad_title');
  expect(validateHabits([{ title: 'Read', targetPerWeek: 0 }], o)).toBe('bad_target');
  expect(validateHabits([{ title: 'Read', targetPerWeek: 2.5 }], o)).toBe('bad_target');
  expect(validateHabits([{ title: 'Read', targetPerWeek: 8 }], o)).toBe('bad_target');
});
test('mid-week activation caps the target at days left', () => {
  expect(daysLeftInWeek('2027-01-04', '2027-01-07')).toBe(4); // Thu..Sun
  const o = { isPremium: false, weekStart: '2027-01-04', activationDate: '2027-01-07' };
  expect(validateHabits([{ title: 'Gym', targetPerWeek: 5 }], o)).toBe('target_too_high');
  expect(validateHabits([{ title: 'Gym', targetPerWeek: 4 }], o)).toBeNull();
});
test('setup week options: settle day offers next week; midweek offers current (if free) and next', () => {
  expect(setupWeekOptions('2027-01-03', 0, [])).toEqual(['2027-01-04']);
  expect(setupWeekOptions('2027-01-06', 0, [])).toEqual(['2027-01-04', '2027-01-11']);
  expect(setupWeekOptions('2027-01-06', 0, ['2027-01-04'])).toEqual(['2027-01-11']);
  expect(setupWeekOptions('2027-01-08', 5, [])).toEqual(['2027-01-09']); // Friday settle
});
test('schedule change never overlaps the existing pact', () => {
  // Pact Mon 4 .. Sun 10 exists; couple switches to Friday settle on Wed 6.
  // Next Friday-ending week (Sat 9 .. Fri 15) overlaps, so the one after is offered.
  expect(setupWeekOptions('2027-01-06', 5, ['2027-01-04'])).toEqual(['2027-01-16']);
});
test('schedule change steps past consecutive existing pacts', () => {
  expect(setupWeekOptions('2027-01-06', 5, ['2027-01-04', '2027-01-11'])).toEqual(['2027-01-23']);
});
test('check-in date must be inside the week, on/after activation, not in the future', () => {
  expect(checkinDateAllowed('2027-01-06', '2027-01-04', '2027-01-05', '2027-01-07')).toBe(true);
  expect(checkinDateAllowed('2027-01-04', '2027-01-04', '2027-01-05', '2027-01-07')).toBe(false);
  expect(checkinDateAllowed('2027-01-08', '2027-01-04', '2027-01-03', '2027-01-07')).toBe(false);
  expect(checkinDateAllowed('2027-01-11', '2027-01-04', '2027-01-03', '2027-01-11')).toBe(false);
});
