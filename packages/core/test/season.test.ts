import { describe, expect, it } from 'vitest';
import { seasonStatus, seasonWeekIndex, validateDream, SEASON_WEEKS, DEFAULT_STAMPS_NEEDED } from '../src/season';

describe('season', () => {
  it('constants', () => {
    expect(SEASON_WEEKS).toBe(8);
    expect(DEFAULT_STAMPS_NEEDED).toBe(6);
  });
  it('seasonStatus', () => {
    expect(seasonStatus(6, 6, 6)).toBe('earned');
    expect(seasonStatus(5, 6, 8)).toBe('missed');
    expect(seasonStatus(1, 6, 4)).toBe('missed');
    expect(seasonStatus(2, 6, 4)).toBe('active');
    expect(seasonStatus(0, 6, 0)).toBe('active');
    expect(seasonStatus(6, 6, 8)).toBe('earned');
    expect(seasonStatus(5, 6, 20)).toBe('missed');
  });
  it('seasonWeekIndex', () => {
    expect(seasonWeekIndex('2027-01-04', '2027-02-22')).toBe(8);
    expect(seasonWeekIndex('2027-01-04', '2027-01-04')).toBe(1);
    expect(seasonWeekIndex('2027-01-04', '2027-01-13')).toBe(2);
    expect(seasonWeekIndex('2027-01-04', '2027-03-15')).toBe(11);
  });
  it('validateDream', () => {
    expect(validateDream('Weekend in Bath', 9)).toBe('bad_stamps');
    expect(validateDream('Weekend in Bath', 3)).toBe('bad_stamps');
    expect(validateDream('Weekend in Bath', 5.5)).toBe('bad_stamps');
    expect(validateDream('Weekend in Bath', 4)).toBeNull();
    expect(validateDream('Weekend in Bath', 8)).toBeNull();
    expect(validateDream('   ', 6)).toBe('bad_title');
    expect(validateDream('x'.repeat(61), 6)).toBe('bad_title');
    expect(validateDream('x'.repeat(60), 6)).toBeNull();
  });
});
