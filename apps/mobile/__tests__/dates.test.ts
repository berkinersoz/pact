import { cityOf, sayDay, sayWeek } from '../src/dates';

test('a day is its month and number, with the year only when it isn’t this one', () => {
  expect(sayDay('2027-02-07', '2027-01-03')).toBe('Feb 7');
  expect(sayDay('2027-02-07', '2026-12-31')).toBe('Feb 7, 2027');
  expect(sayDay('2026-12-31', '2027-01-01')).toBe('Dec 31, 2026');
});

test('a week names its month once when it can', () => {
  expect(sayWeek('2026-12-21', '2026-12-31')).toBe('Dec 21 to 27');
  expect(sayWeek('2026-12-28', '2026-12-31')).toBe('Dec 28 to Jan 3');
  expect(sayWeek('2026-06-01', '2027-01-01')).toBe('Jun 1 to 7, 2026');
});

test('a time zone is said as its city', () => {
  expect(cityOf('America/New_York')).toBe('New York');
  expect(cityOf('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
  expect(cityOf('UTC')).toBe('UTC');
});
