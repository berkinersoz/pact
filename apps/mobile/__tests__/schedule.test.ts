import { clockIn, weekdayOf } from '../src/schedule';

test('days and times are read in the couple’s zone', () => {
  expect(weekdayOf('2027-01-03')).toBe(0);
  expect(weekdayOf('2027-01-09')).toBe(6);
  expect(clockIn('2027-01-03T18:00:00Z', 'Europe/London')).toBe('18:00');
  expect(clockIn('2027-01-03T21:15:00Z', 'Europe/Istanbul')).toBe('00:15');
});
