import {
  finalizeDeadline, localDate, settleOpensAt, weekDates, weekEnd, weekStartFor, weeksToOpen,
} from '../../../packages/core/src/index.ts';
import { db } from './db.ts';
import type { CoupleContext } from './db.ts';
import { dbFail } from './errors.ts';

type Schedule = { timezone: string; settle_weekday: number; settle_time: string };

async function loadSchedule(coupleId: string): Promise<Schedule> {
  const { data, error } = await db.from('couples').select('timezone, settle_weekday, settle_time').eq('id', coupleId).single();
  dbFail(error);
  return data as Schedule;
}

/** Opens every week that has started since the last one. */
async function openWeeks(c: CoupleContext): Promise<void> {
  const [s, last, first] = await Promise.all([
    loadSchedule(c.coupleId),
    db.from('weeks').select('week_start').eq('couple_id', c.coupleId)
      .order('week_start', { ascending: false }).limit(1).maybeSingle(),
    db.from('habits').select('active_from').eq('couple_id', c.coupleId).eq('status', 'active')
      .order('active_from').limit(1).maybeSingle(),
  ]);
  dbFail(last.error);
  dbFail(first.error);
  if (!first.data) return;

  const starts = weeksToOpen({
    lastWeekStart: last.data?.week_start ?? null,
    firstActiveDay: first.data.active_from,
    today: localDate(c.now, s.timezone),
    settleWeekday: s.settle_weekday,
  });
  for (const start of starts) {
    // Idempotent: a week that is already there is left alone.
    const { error } = await db.rpc('open_week', {
      p_couple: c.coupleId,
      p_week_start: start,
      p_opens: settleOpensAt(start, s.timezone, s.settle_time).toISOString(),
      p_finalize: finalizeDeadline(start, s.timezone, s.settle_time).toISOString(),
    });
    dbFail(error);
  }
}

/**
 * Brings a couple up to `c.now`. Every action that reads or writes habits, weeks, Dreams or the
 * schedule calls this first, so nothing depends on the hourly job having run.
 */
export async function syncCouple(c: CoupleContext): Promise<void> {
  const { error } = await db.rpc('rest_habits', { p_couple: c.coupleId, p_now: c.now.toISOString() });
  dbFail(error);
  await openWeeks(c);
}

/**
 * The day a habit that starts now can first be checked in: today, or tomorrow for someone on their
 * own whose week has already closed at the settle time.
 */
export async function startDay(c: CoupleContext): Promise<string> {
  const s = await loadSchedule(c.coupleId);
  const today = localDate(c.now, s.timezone);
  if (c.partnerId) return today;
  const { data: week, error } = await db.from('weeks').select('week_start, settle_opens_at')
    .eq('couple_id', c.coupleId).order('week_start', { ascending: false }).limit(1).maybeSingle();
  dbFail(error);
  const start = weekStartFor(today, s.settle_weekday);
  const closes = week && weekEnd(week.week_start) >= today
    ? new Date(week.settle_opens_at)
    : settleOpensAt(start, s.timezone, s.settle_time);
  return c.now >= closes ? weekDates(today)[1]! : today;
}
