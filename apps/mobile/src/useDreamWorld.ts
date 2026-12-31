import { useCouple, useDreams, useHabits, useMe, useWeeks, type CoupleData, type DreamRows, type WeekRows } from './queries';
import type { HabitRow } from './types';
import { useToday } from './useToday';

export type DreamWorld = CoupleData & DreamRows & WeekRows & { userId: string; habits: HabitRow[]; today: string };

/** Everything the Dream screens read, once all of it is there. What is on the phone stays when a new load fails. */
export function useDreamWorld(): { world: DreamWorld | null; failed: boolean; stale: boolean; retry: () => void } {
  const me = useMe(), couple = useCouple(), dreams = useDreams(), habits = useHabits(), weeks = useWeeks();
  const today = useToday(couple.data?.couple.timezone ?? 'UTC');
  const reads = [me, couple, dreams, habits, weeks];
  const world = me.data && couple.data && dreams.data && habits.data && weeks.data
    ? { ...couple.data, ...dreams.data, ...weeks.data, userId: me.data.userId, habits: habits.data, today }
    : null;
  const failing = reads.some((r) => r.isError);
  return { world, failed: failing && !world, stale: failing && !!world, retry: () => { for (const r of reads) if (r.isError) void r.refetch(); } };
}
