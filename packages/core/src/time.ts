import { TZDate } from '@date-fns/tz';
import { addDays, addHours, format, parseISO } from 'date-fns';

export type SettleSchedule = { weekday: number; time: string };

export const DEFAULT_SCHEDULE: SettleSchedule = { weekday: 0, time: '18:00' };
export const FINALIZE_AFTER_HOURS = 18;

export function validateSchedule(s: SettleSchedule): boolean {
  if (!Number.isInteger(s.weekday) || s.weekday < 0 || s.weekday > 6) return false;
  const m = /^(\d{2}):(\d{2})$/.exec(s.time);
  if (!m) return false;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h >= 0 && h <= 23 && min % 15 === 0 && min <= 45;
}

// Date-only maths runs on UTC-noon instants so DST can never shift a date.
function utcNoon(d: string): Date {
  return parseISO(`${d}T12:00:00Z`);
}
function fmt(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function addDaysStr(d: string, n: number): string {
  return fmt(addDays(utcNoon(d), n));
}

export function localDate(instant: Date, tz: string): string {
  return format(new TZDate(instant, tz), 'yyyy-MM-dd');
}

export function weekStartFor(date: string, settleWeekday: number): string {
  const dow = utcNoon(date).getUTCDay();
  const daysToSettle = (settleWeekday - dow + 7) % 7;
  return addDaysStr(date, daysToSettle - 6);
}

export function weekEnd(weekStart: string): string {
  return addDaysStr(weekStart, 6);
}

export function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysStr(weekStart, i));
}

export function settleOpensAt(weekStart: string, tz: string, settleTime: string): Date {
  const [y, mo, d] = weekEnd(weekStart).split('-').map(Number) as [number, number, number];
  const [h, mi] = settleTime.split(':').map(Number) as [number, number];
  return new Date(new TZDate(y, mo - 1, d, h, mi, 0, tz).getTime());
}

export function finalizeDeadline(weekStart: string, tz: string, settleTime: string): Date {
  return addHours(settleOpensAt(weekStart, tz, settleTime), FINALIZE_AFTER_HOURS);
}

export function addWeeks(weekStart: string, n: number): string {
  return addDaysStr(weekStart, n * 7);
}

/**
 * Start dates of the weeks to open: every week after the last one that has started by `today`,
 * leaving out weeks that ended before the first active day. Weeks never overlap, so after a
 * settle-day change there can be a gap of up to 6 days before the next one.
 */
export function weeksToOpen(o: {
  lastWeekStart: string | null;
  firstActiveDay: string;
  today: string;
  settleWeekday: number;
}): string[] {
  const lastEnd = o.lastWeekStart === null ? null : weekEnd(o.lastWeekStart);
  const from = lastEnd !== null && lastEnd >= o.firstActiveDay ? addDaysStr(lastEnd, 1) : o.firstActiveDay;
  let start = weekStartFor(from, o.settleWeekday);
  if (lastEnd !== null && start <= lastEnd) start = addWeeks(start, 1);
  const starts: string[] = [];
  for (; start <= o.today; start = addWeeks(start, 1)) starts.push(start);
  return starts;
}
