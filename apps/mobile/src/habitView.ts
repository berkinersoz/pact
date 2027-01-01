import { daysLeftInWeek, localDate, MAX_HABITS, weekDates, weekEnd, weekStartFor } from '@pact/core';
import { copy } from './copy';
import { cityOf } from './dates';
import { weekOf, weekStartNow } from './dreamView';
import { clockIn, weekdayOf } from './schedule';
import type { HabitOfferRow, HabitRow, WeekRow } from './types';
import type { HabitView } from './ui/HabitCarousel';
import type { HabitWorld } from './useHabitWorld';

const t = copy.habit;

/**
 * Where a habit stands between the two of you. `alone`, `unshown` and `asking` were begun before the partner
 * joined, so they can be checked in without their half. `waiting`, `idea` and `resting` can't.
 */
export type HabitState = 'sealed' | 'alone' | 'unshown' | 'asking' | 'waiting' | 'idea' | 'resting';

export const openOffer = (w: Pick<HabitWorld, 'habitOffers'>, habitId: string): HabitOfferRow | null =>
  w.habitOffers.find((o) => o.habit_id === habitId && o.status === 'open') ?? null;

export function habitState(h: HabitRow, w: HabitWorld): HabitState {
  const offer = openOffer(w, h.id);
  if (h.status === 'resting') return 'resting';
  if (h.status === 'waiting') return offer && offer.from_user !== w.userId ? 'idea' : 'waiting';
  if (h.sealed) return 'sealed';
  return !w.partner ? 'alone' : offer ? 'asking' : 'unshown';
}

/** 'Read 10 pages': what someone wrote in the first blank, as a name. */
export const habitName = ({ what }: { what: string }) => what.charAt(0).toUpperCase() + what.slice(1);

export const partnerName = (w: Pick<HabitWorld, 'partner'>) => w.partner?.display_name ?? copy.partner;

const dayAfter = (date: string) => weekDates(date)[1]!;
const dayBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
const dayName = (date: string) => copy.schedule.weekdays[weekdayOf(date)]!;
/** 'tomorrow', or 'on Friday'. */
export const whenIs = (date: string, today: string) => (date === dayAfter(today) ? t.tomorrow : t.on(dayName(date).name));

/** Your habits as they stand on a day: under way (or in their last week), waiting, resting. */
export function myHabits(w: HabitWorld, on: string = w.today): HabitView[] {
  const week = weekOf(w.weeks, on);
  const next = weekStartNow(w.couple, w.weeks, w.today);
  const name = partnerName(w);
  const order = { active: 0, ended: 0, waiting: 1, resting: 2 };
  return w.habits.filter((h) => h.user_id === w.userId).sort((a, b) => order[a.status] - order[b.status]).flatMap((h): HabitView[] => {
    const row = week && w.habitWeeks.find((r) => r.week_id === week.id && r.habit_id === h.id);
    if (!row && (h.status === 'ended' || on < w.today)) return [];
    const state = habitState(h, w);
    const done = row ? w.checkins.filter((c) => c.habit_id === h.id && c.local_date >= row.first_day && c.local_date <= weekEnd(week!.week_start)) : [];
    const target = row ? row.target : h.target;
    const here = done.find((c) => c.local_date === on);
    const running = h.status === 'active' || h.status === 'ended';
    // Its first day lies ahead, or a settled week still covers today and the next one hasn't begun.
    const first = !running ? null : row ? row.first_day : [h.active_from ?? '', next].sort()[1]!;
    const startsOn = first !== null && first > on ? first : undefined;
    const waiting = state === 'waiting' ? { line: t.waitingFor(name), detail: t.startsWith(name), action: t.takeBack }
      : state === 'idea' ? { line: t.idea(name), detail: t.startsAgreed }
        : state === 'resting' ? { line: t.resting, detail: t.restingLine, action: t.pickUp }
          : startsOn && on === w.today ? { line: (h.active_from ?? '') > on ? t.starts(whenIs(startsOn, on)) : t.nextWeek(whenIs(startsOn, on)), detail: h.cue } : undefined;
    const partners = openOffer(w, h.id)?.from_user === w.partner?.user_id;
    const half = state === 'asking' ? (partners ? t.idea(name) : t.waitingFor(name)) : state === 'alone' || state === 'unshown' ? t.half : undefined;
    const note = h.status === 'ended' ? t.ends : row && row.first_day > week!.week_start && row.target < h.target && row.target === daysLeftInWeek(week!.week_start, row.first_day) ? t.short : undefined;
    return [{
      id: h.id, name: habitName(h), who: h.identity, state, target,
      count: Math.min(done.length, target), extra: Math.max(0, done.length - target), doneToday: !!here,
      ...(here && { checkinId: here.id }), ...(here?.photo_path && { photoPath: here.photo_path }),
      ...(startsOn && { startsOn }), ...(waiting && { waiting }), ...(half && { half }), ...(note && { note }),
    }];
  });
}

/** Habits you began before your partner joined, and haven't asked them to seal. */
export const unshown = (w: Pick<HabitWorld, 'habits' | 'habitOffers' | 'userId'>): HabitRow[] =>
  w.habits.filter((h) => h.user_id === w.userId && h.status === 'active' && !h.sealed && !openOffer(w, h.id));

/** The day the next week begins: 'Monday'. New numbers and favours hold from then. */
export const nextWeekDay = (w: HabitWorld): string =>
  dayName(dayAfter(weekEnd(weekOf(w.weeks, w.today)?.week_start ?? weekStartNow(w.couple, w.weeks, w.today)))).name;

/** Something your partner wants an answer to: a promise of theirs, an answer to your version, or a change of one you both sealed. */
export type Ask = { kind: 'seal' | 'reply' | 'change'; habit: HabitRow; offer: HabitOfferRow; mine: HabitOfferRow | null };

/** Oldest first. */
export function asks(w: HabitWorld): Ask[] {
  return w.habits.flatMap((habit): Ask[] => {
    const offer = openOffer(w, habit.id);
    if (!offer || offer.from_user === w.userId) return [];
    const all = w.habitOffers.filter((o) => o.habit_id === habit.id);
    // Once a version was sealed or lapsed, a new round began.
    const began = all.filter((o) => o.status === 'accepted' || o.status === 'expired').map((o) => o.sent_at).sort().at(-1) ?? '';
    const mine = all.filter((o) => o.from_user === w.userId && o.status === 'answered' && o.sent_at > began).sort((a, b) => (a.sent_at < b.sent_at ? 1 : -1))[0] ?? null;
    return [{ kind: mine ? 'reply' : habit.sealed ? 'change' : 'seal', habit, offer, mine }];
  }).sort((a, b) => (a.offer.sent_at < b.offer.sent_at ? -1 : 1));
}

/** How many more habits you can make. */
export const placesLeft = (w: HabitWorld) =>
  MAX_HABITS - w.habits.filter((h) => h.user_id === w.userId && (h.status === 'active' || h.status === 'waiting')).length;

/** The seven dates over Today. Earlier ones can be filled in. */
export function weekStrip(w: HabitWorld) {
  const { today } = w;
  const start = w.weeks.find((k) => k.week_start <= today && today <= weekEnd(k.week_start))?.week_start ?? weekStartFor(today, w.couple.settle_weekday);
  const open = openDays(w);
  const any = myHabits(w).some((h) => !h.waiting);
  return weekDates(start).map((date) => ({
    date, day: Number(date.slice(8)), name: date === today ? t.today : dayName(date).short, today: date === today, canOpen: any && open.includes(date),
  }));
}

const GRID_WEEKS = 12;
/** The last weeks since a habit began, oldest first. `month`: a new month begins in this column. */
export function habitGrid(w: Pick<HabitWorld, 'today' | 'couple'>, began: string): { days: string[]; month: boolean }[] {
  const first = weekStartFor(began, w.couple.settle_weekday);
  const weeks: string[][] = [];
  for (let start = weekStartFor(w.today, w.couple.settle_weekday); start >= first && weeks.length < GRID_WEEKS; start = weekStartFor(dayBefore(start), w.couple.settle_weekday)) {
    weeks.unshift(weekDates(start));
  }
  const month = (i: number) => weeks[i]?.[0]!.slice(0, 7);
  // The first column's month gives way when the next one is named right beside it.
  return weeks.map((days, i) => ({ days, month: i === 0 ? weeks.length === 1 || month(0) === month(1) : month(i) !== month(i - 1) }));
}

/** Every day up to today in a week that isn't settled. */
export function openDays(w: Pick<HabitWorld, 'weeks' | 'today'>): string[] {
  return w.weeks.filter((k) => k.status === 'open').flatMap((k) => weekDates(k.week_start)).filter((d) => d <= w.today).sort();
}

/** The week before this one, while you can still fill it in. */
export function lastOpenWeek(w: HabitWorld, now: Date): WeekRow | null {
  return w.weeks.find((k) => k.status === 'open' && weekEnd(k.week_start) < w.today && now < new Date(k.finalize_at)
    && w.habitWeeks.some((r) => r.week_id === k.id && r.user_id === w.userId)) ?? null;
}

/** 'Monday at 12:00', with the couple's city when the phone is in another time zone. */
export function dayAt(moment: string, timezone: string, phone = Intl.DateTimeFormat().resolvedOptions().timeZone): string {
  return t.dayAt(dayName(localDate(new Date(moment), timezone)).name, clockIn(moment, timezone), phone === timezone ? null : cityOf(timezone));
}

export const doneLine = (count: number, target: number) => (count >= target ? t.kept : t.toGo(target - count));
