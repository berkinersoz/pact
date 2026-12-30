import { weekDates, weekEnd } from './time.ts';

export const MAX_HABITS = 3;
/** What, cue, identity and a favour. */
export const TEXT_MAX = 40;
/** The line with a suggestion, a jar memory, a best moment. */
export const LINE_MAX = 80;
/** A habit nobody answers rests after this many days. */
export const REST_AFTER_DAYS = 7;

/** 1..max characters after trimming, counted like Postgres `char_length` (an emoji is one). */
export function validText(s: string, max: number = TEXT_MAX): boolean {
  const length = [...s.trim()].length;
  return length >= 1 && length <= max;
}

export function validTarget(n: number): boolean {
  return Number.isInteger(n) && n >= 1 && n <= 7;
}

/** Days from `firstDay` to the settle day inclusive; 7 if `firstDay` is before the week. */
export function daysLeftInWeek(weekStart: string, firstDay: string): number {
  return weekDates(weekStart).filter((d) => d >= firstDay).length;
}

/** The target for one week: a habit that starts mid-week never needs more days than are left. */
export function weekTarget(target: number, weekStart: string, firstDay: string): number {
  return Math.min(target, daysLeftInWeek(weekStart, firstDay));
}

export function checkinDateAllowed(date: string, weekStart: string, firstDay: string, today: string): boolean {
  return date >= weekStart && date <= weekEnd(weekStart) && date >= firstDay && date <= today;
}

export function restsAt(sentAt: Date): Date {
  return new Date(sentAt.getTime() + REST_AFTER_DAYS * 86_400_000);
}

/** The values both partners agree on. */
export type Terms = { target: number; cue: string; favourId: string | null };

export function sameTerms(a: Terms, b: Terms): boolean {
  return a.target === b.target && a.cue.trim() === b.cue.trim() && a.favourId === b.favourId;
}

export type Pace = 'done' | 'on_track' | 'tight' | 'out_of_reach';

/** `daysLeft` is the number of days that can still get a check-in. */
export function pace(o: { target: number; count: number; daysLeft: number }): Pace {
  const needed = o.target - o.count;
  if (needed <= 0) return 'done';
  if (needed > o.daysLeft) return 'out_of_reach';
  return needed === o.daysLeft ? 'tight' : 'on_track';
}
