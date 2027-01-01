import { addWeeks, earliestArrival, weekEnd, weekStartFor } from '@pact/core';
import type { CheckinRow, CoupleRow, DreamOfferRow, DreamRow, HabitRow, HabitWeekRow, WeekFeelingRow, WeekRow } from './types';

/** What the couple's Dream needs next, and from whom. */
export type DreamStage =
  | { kind: 'none' }
  | { kind: 'saved'; dream: DreamRow }
  /** Yours is with your partner; your partner asks; your partner answered yours (`mine`) with their own. */
  | { kind: 'waiting' | 'asked' | 'reply'; dream: DreamRow; offer: DreamOfferRow; mine: DreamOfferRow | null }
  /** On the way. `offer` suggests another number of steps. */
  | { kind: 'active'; dream: DreamRow; taken: number; offer: DreamOfferRow | null };

const newestFirst = (a: DreamOfferRow, b: DreamOfferRow) => (a.sent_at < b.sent_at ? 1 : -1);

export function dreamStage({ dreams, offers, weeks }: { dreams: DreamRow[]; offers: DreamOfferRow[]; weeks: WeekRow[] }, userId: string): DreamStage {
  const openFor = (d: DreamRow) => offers.find((o) => o.dream_id === d.id && o.status === 'open') ?? null;
  const active = dreams.find((d) => d.status === 'active');
  if (active) return { kind: 'active', dream: active, taken: takenSteps(weeks, active.id), offer: openFor(active) };
  const waiting = dreams.find((d) => d.status === 'waiting');
  const offer = waiting && openFor(waiting);
  if (waiting && offer) {
    if (offer.from_user === userId) return { kind: 'waiting', dream: waiting, offer, mine: null };
    const mine = offers.filter((o) => o.dream_id === waiting.id && o.from_user === userId && o.status === 'answered').sort(newestFirst)[0] ?? null;
    return { kind: mine ? 'reply' : 'asked', dream: waiting, offer, mine };
  }
  const saved = waiting ?? dreams.find((d) => d.status === 'saved');
  return saved ? { kind: 'saved', dream: saved } : { kind: 'none' };
}

const stepWeeks = (weeks: WeekRow[], dreamId: string) => weeks.filter((w) => w.dream_id === dreamId && w.status === 'final' && w.step_number !== null);

export function takenSteps(weeks: WeekRow[], dreamId: string): number {
  return Math.max(0, ...stepWeeks(weeks, dreamId).map((w) => w.step_number!));
}

/** The week that contains today and can still change. The one before it may be open too, until it is settled. */
export function weekOf(weeks: WeekRow[], today: string): WeekRow | null {
  return weeks.find((w) => w.status === 'open' && w.week_start <= today && today <= weekEnd(w.week_start)) ?? null;
}

export type Progress = { habitId: string; name: string; count: number; target: number };

/** What each of you has done of the habits that bring the next step. */
export function nextStep(
  { habits, weeks, habitWeeks, checkins }: { habits: HabitRow[]; weeks: WeekRow[]; habitWeeks: HabitWeekRow[]; checkins: CheckinRow[] },
  userId: string, today: string,
): { you: Progress[]; partner: Progress[] } {
  const week = weekOf(weeks, today);
  const all = habits.flatMap((h) => {
    const row = week && habitWeeks.find((w) => w.week_id === week.id && w.habit_id === h.id);
    // Switching a habit off holds from next week, so this week's own row decides.
    const counts = row ? row.counts_toward_dream : h.status === 'active' && h.counts_toward_dream;
    if (!counts) return [];
    const done = row ? checkins.filter((c) => c.habit_id === h.id && c.local_date >= row.first_day && c.local_date <= weekEnd(week!.week_start)).length : 0;
    const target = row ? row.target : h.target;
    return [{ user: h.user_id, habitId: h.id, name: h.what, count: Math.min(done, target), target }];
  });
  const of = (mine: boolean) => all.filter((h) => (h.user === userId) === mine).map(({ user: _, ...rest }) => rest);
  return { you: of(true), partner: of(false) };
}

export type Receipt = { step: number; weekStart: string; you: string; partner: string; best?: string };

/** The weeks that brought this Dream's steps, newest first. */
export function receipts(
  { weeks, habitWeeks, feelings }: { weeks: WeekRow[]; habitWeeks: HabitWeekRow[]; feelings: WeekFeelingRow[] },
  dreamId: string, userId: string,
): Receipt[] {
  return stepWeeks(weeks, dreamId).sort((a, b) => b.step_number! - a.step_number!).map((w) => {
    const total = (mine: boolean) => {
      const rows = habitWeeks.filter((h) => h.week_id === w.id && h.counts_toward_dream && (h.user_id === userId) === mine);
      const target = rows.reduce((n, h) => n + h.target, 0);
      return `${rows.reduce((n, h) => n + Math.min(h.count ?? 0, h.target), 0)} of ${target}`;
    };
    const moments = feelings.filter((f) => f.week_id === w.id && f.best_moment);
    const best = (moments.find((f) => f.user_id === userId) ?? moments[0])?.best_moment;
    return { step: w.step_number!, weekStart: w.week_start, you: total(true), partner: total(false), ...(best ? { best } : {}) };
  });
}

/**
 * The day the Dream is reached if every week from now on is good: the last day of the week with the last step.
 * Pass `started_on` once it is on its way. Then last week, while it isn't settled, can still bring a step.
 */
export function arrival(
  couple: CoupleRow, weeks: WeekRow[], dream: { steps: number; taken: number; started_on?: string | null }, today: string,
): string {
  const ends = (w: WeekRow) => weekEnd(w.week_start);
  const unsettled = weeks.filter((w) => w.status === 'open' && ends(w) < today && !!dream.started_on && dream.started_on <= ends(w)).map(ends).sort();
  const left = Math.max(1, dream.steps - dream.taken);
  if (left <= unsettled.length) return unsettled[left - 1]!;

  // Weeks never overlap, and a new settle-up day holds from the next week on.
  const from = (free: string) => {
    const start = weekStartFor(free, couple.settle_weekday);
    return start < free ? addWeeks(start, 1) : start;
  };
  const last = weeks.reduce<string | null>((max, w) => (max === null || w.week_start > max ? w.week_start : max), null);
  const free = last === null ? null : addWeeks(last, 1);
  const first = weekOf(weeks, today)?.week_start ?? (free === null || free <= today ? startAround(today, free, couple.settle_weekday) : from(free));
  const more = left - unsettled.length - 1;
  return more === 0 ? weekEnd(first) : earliestArrival({ steps: more, taken: 0, currentWeekStart: from(addWeeks(first, 1)) });
}

/** The first day of the week around today, or of the next one when an earlier week still covers today. */
export function weekStartNow(couple: CoupleRow, weeks: WeekRow[], today: string): string {
  const last = weeks.reduce<string | null>((max, w) => (max === null || w.week_start > max ? w.week_start : max), null);
  return weekOf(weeks, today)?.week_start ?? startAround(today, last === null ? null : addWeeks(last, 1), couple.settle_weekday);
}

/** The start of the week around today, unless an earlier week still covers part of it. */
function startAround(today: string, free: string | null, weekday: number): string {
  const start = weekStartFor(today, weekday);
  return free !== null && start < free ? addWeeks(start, 1) : start;
}
