import { describe, expect, it } from 'vitest';
import {
  checkinDateAllowed, daysLeftInWeek, LINE_MAX, MAX_HABITS, pace, restsAt, sameTerms, TEXT_MAX, validTarget, validText, weekTarget,
} from '../src/habits';

describe('limits', () => {
  it('constants', () => expect([MAX_HABITS, TEXT_MAX, LINE_MAX]).toEqual([3, 40, 80]));
  it('texts are 1 to 40 characters after trimming, or a given limit', () => {
    expect(validText('  a walk ')).toBe(true);
    expect(validText('   ')).toBe(false);
    expect(validText('x'.repeat(40))).toBe(true);
    expect(validText('x'.repeat(41))).toBe(false);
    expect(validText('x'.repeat(80), LINE_MAX)).toBe(true);
    expect(validText('🏃'.repeat(40))).toBe(true); // an emoji is one character, as in Postgres
  });
  it('targets are whole numbers from 1 to 7', () => {
    expect([0, 1, 7, 8, 2.5].map(validTarget)).toEqual([false, true, true, false, false]);
  });
});

describe('weekTarget', () => {
  it('a habit sealed mid-week never needs more days than are left', () => {
    expect(weekTarget(5, '2027-01-04', '2027-01-07')).toBe(4); // sealed Thursday
    expect(weekTarget(3, '2027-01-04', '2027-01-07')).toBe(3);
    expect(weekTarget(7, '2027-01-04', '2027-01-10')).toBe(1);
    expect(weekTarget(7, '2027-01-04', '2026-12-01')).toBe(7);
  });
  it('daysLeftInWeek counts the first day and the settle day', () => {
    expect(daysLeftInWeek('2027-01-04', '2027-01-07')).toBe(4);
    expect(daysLeftInWeek('2027-01-04', '2027-01-11')).toBe(0);
  });
});

it('a waiting habit rests 7 days after the last answer', () => {
  expect(restsAt(new Date('2027-01-04T09:00:00Z'))).toEqual(new Date('2027-01-11T09:00:00Z'));
});

it('sameTerms ignores spaces around the cue', () => {
  const a = { target: 3, cue: ' after dinner ', favourId: 'f' };
  expect(sameTerms(a, { target: 3, cue: 'after dinner', favourId: 'f' })).toBe(true);
  expect(sameTerms(a, { target: 4, cue: 'after dinner', favourId: 'f' })).toBe(false);
  expect(sameTerms(a, { target: 3, cue: 'after dinner', favourId: null })).toBe(false);
});

it('pace', () => {
  expect(pace({ target: 3, count: 3, daysLeft: 0 })).toBe('done');
  expect(pace({ target: 3, count: 1, daysLeft: 3 })).toBe('on_track');
  expect(pace({ target: 3, count: 1, daysLeft: 2 })).toBe('tight');
  expect(pace({ target: 3, count: 1, daysLeft: 1 })).toBe('out_of_reach');
});

it('check-in dates: inside the week, from the first day, never in the future', () => {
  const ok = (date: string, today = '2027-01-08') => checkinDateAllowed(date, '2027-01-04', '2027-01-06', today);
  expect(ok('2027-01-06')).toBe(true);
  expect(ok('2027-01-08')).toBe(true);
  expect(ok('2027-01-05')).toBe(false);
  expect(ok('2027-01-09')).toBe(false);
  expect(ok('2027-01-11', '2027-01-12')).toBe(false);
});
