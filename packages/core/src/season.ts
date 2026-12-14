export const SEASON_WEEKS = 8;
export const DEFAULT_STAMPS_NEEDED = 6;

export function validateDream(title: string, stampsNeeded: number): 'bad_title' | 'bad_stamps' | null {
  const t = title.trim();
  if (t.length < 1 || t.length > 60) return 'bad_title';
  if (!Number.isInteger(stampsNeeded) || stampsNeeded < 4 || stampsNeeded > 8) return 'bad_stamps';
  return null;
}

// 1-based season week of `weekStart`; may exceed 8. Week starts can differ in weekday
// after a schedule change, so use whole days floored to weeks.
export function seasonWeekIndex(firstWeekStart: string, weekStart: string): number {
  const a = Date.parse(`${firstWeekStart}T12:00:00Z`);
  const b = Date.parse(`${weekStart}T12:00:00Z`);
  const days = Math.round((b - a) / 86_400_000);
  return Math.floor(days / 7) + 1;
}

export function seasonStatus(
  stamps: number,
  stampsNeeded: number,
  weeksElapsed: number,
): 'active' | 'earned' | 'missed' {
  if (stamps >= stampsNeeded) return 'earned';
  const elapsed = Math.min(SEASON_WEEKS, Math.max(0, weeksElapsed));
  if (elapsed >= SEASON_WEEKS) return 'missed';
  if (stamps + (SEASON_WEEKS - elapsed) < stampsNeeded) return 'missed';
  return 'active';
}
