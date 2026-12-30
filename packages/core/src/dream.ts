import { addWeeks, weekEnd } from './time.ts';

export const STEPS_MIN = 4;
export const STEPS_MAX = 12;
export const STEPS_DEFAULT = 8;
export const DREAM_NAME_MAX = 60;

export function validateDream(name: string, steps: number): 'bad_name' | 'bad_steps' | null {
  const length = [...name.trim()].length;
  if (length < 1 || length > DREAM_NAME_MAX) return 'bad_name';
  if (!Number.isInteger(steps) || steps < STEPS_MIN || steps > STEPS_MAX) return 'bad_steps';
  return null;
}

/** A running Dream can get longer or shorter, but never as short as the steps already taken. */
export function stepsChangeAllowed(steps: number, taken: number): boolean {
  return Number.isInteger(steps) && steps >= STEPS_MIN && steps <= STEPS_MAX && steps > taken;
}

/** The last day of the week that brings the last step if every week from this one on is good. */
export function earliestArrival(o: { steps: number; taken: number; currentWeekStart: string }): string {
  const weeks = Math.max(1, o.steps - o.taken);
  return weekEnd(addWeeks(o.currentWeekStart, weeks - 1));
}
