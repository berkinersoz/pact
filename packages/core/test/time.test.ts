import { localDate, weekStartFor, weekEnd, weekDates, settleOpensAt, finalizeDeadline, addWeeks, validateSchedule } from '../src/time';

test('local date follows the couple timezone, not UTC', () => {
  const instant = new Date('2027-01-04T03:30:00Z'); // Sun 3 Jan 22:30 in New York
  expect(localDate(instant, 'America/New_York')).toBe('2027-01-03');
  expect(localDate(instant, 'Europe/Istanbul')).toBe('2027-01-04');
});
test('week is the 7 days ending on the settle day', () => {
  expect(weekStartFor('2027-01-03', 0)).toBe('2026-12-28'); // Sun settle: Mon..Sun
  expect(weekStartFor('2027-01-04', 0)).toBe('2027-01-04');
  expect(weekStartFor('2027-01-06', 5)).toBe('2027-01-02'); // Wed, Fri settle: Sat 2 .. Fri 8
  expect(weekStartFor('2027-01-08', 5)).toBe('2027-01-02'); // settle day itself ends the week
  expect(weekEnd('2027-01-02')).toBe('2027-01-08');
});
test('schedule validation', () => {
  expect(validateSchedule({ weekday: 5, time: '20:30' })).toBe(true);
  expect(validateSchedule({ weekday: 7, time: '20:30' })).toBe(false);
  expect(validateSchedule({ weekday: 5, time: '20:10' })).toBe(false);
  expect(validateSchedule({ weekday: 5, time: '24:00' })).toBe(false);
});
test('DST week still has 7 local dates', () => {
  expect(weekDates('2027-03-08')).toEqual(['2027-03-08','2027-03-09','2027-03-10','2027-03-11','2027-03-12','2027-03-13','2027-03-14']);
});
test('settle opens at the chosen local time and finalizes 18 h later, across DST', () => {
  expect(settleOpensAt('2027-03-08', 'America/New_York', '18:00').toISOString()).toBe('2027-03-14T22:00:00.000Z'); // EDT
  expect(finalizeDeadline('2027-03-08', 'America/New_York', '18:00').toISOString()).toBe('2027-03-15T16:00:00.000Z');
  expect(settleOpensAt('2027-01-02', 'Europe/London', '20:30').toISOString()).toBe('2027-01-08T20:30:00.000Z'); // Fri
});
test('addWeeks', () => { expect(addWeeks('2026-12-28', 2)).toBe('2027-01-11'); });
