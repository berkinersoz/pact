import { errorMessage } from './errors';
import { useApiMutation } from './queries';
import type { HabitRow } from './types';

/** Switches whether a habit counts toward the Dream. On holds for this week, off from the next. */
export function useCountingToggle() {
  const { mutate, isPending, variables, error } = useApiMutation<unknown, { habitId: string; countsTowardDream: boolean }>('updateHabit');
  return {
    busy: isPending ? variables.habitId : null,
    problem: error && errorMessage(error),
    toggle: (h: HabitRow) => mutate({ habitId: h.id, countsTowardDream: !h.counts_toward_dream }),
  };
}

/** The habits that can count toward a Dream: under way, or waiting for a yes. */
export const canCount = (h: HabitRow) => h.status === 'active' || h.status === 'waiting';
