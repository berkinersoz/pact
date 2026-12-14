import { addWeeks, weekDates, weekEnd, weekStartFor } from './time.ts';

export type HabitDraft = { title: string; targetPerWeek: number };
export type DraftError =
  | 'too_few_habits'
  | 'limit_exceeded'
  | 'bad_title'
  | 'bad_target'
  | 'target_too_high';

export function maxHabits(isPremium: boolean): 1 | 3 {
  return isPremium ? 3 : 1;
}

/** Days from the activation date to the settle day inclusive; 7 if activation is before the week. */
export function daysLeftInWeek(weekStart: string, activationDate: string): number {
  return weekDates(weekStart).filter((d) => d >= activationDate).length;
}

export function validateHabits(
  habits: HabitDraft[],
  opts: { isPremium: boolean; weekStart: string; activationDate: string },
): DraftError | null {
  if (habits.length < 1) return 'too_few_habits';
  if (habits.length > maxHabits(opts.isPremium)) return 'limit_exceeded';
  const daysLeft = daysLeftInWeek(opts.weekStart, opts.activationDate);
  for (const h of habits) {
    const title = h.title.trim();
    if (title.length < 1 || title.length > 40) return 'bad_title';
    if (!Number.isInteger(h.targetPerWeek) || h.targetPerWeek < 1 || h.targetPerWeek > 7) {
      return 'bad_target';
    }
    if (h.targetPerWeek > daysLeft) return 'target_too_high';
  }
  return null;
}

function overlaps(a: string, b: string): boolean {
  return a <= weekEnd(b) && b <= weekEnd(a);
}

export function setupWeekOptions(
  today: string,
  settleWeekday: number,
  existingWeekStarts: string[],
): string[] {
  const free = (ws: string) => !existingWeekStarts.some((e) => overlaps(ws, e));
  const current = weekStartFor(today, settleWeekday);
  const next = addWeeks(current, 1);
  const options: string[] = [];
  if (today !== weekEnd(current) && free(current)) options.push(current);
  let candidate = next;
  while (!free(candidate)) candidate = addWeeks(candidate, 1);
  options.push(candidate);
  return options;
}

export function checkinDateAllowed(
  date: string,
  weekStart: string,
  activationDate: string,
  today: string,
): boolean {
  return (
    date >= weekStart && date <= weekEnd(weekStart) && date >= activationDate && date <= today
  );
}
