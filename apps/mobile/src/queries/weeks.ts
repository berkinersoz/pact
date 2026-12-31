import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import type { CheckinRow, HabitWeekRow, WeekFeelingRow, WeekRow } from '../types';
import { useCouple } from './couple';
import { queryKeys } from './keys';

/** Two years. It keeps the habits' weeks under the 1,000 rows the server returns at once. */
const WEEKS = 104;

export type WeekRows = { weeks: WeekRow[]; habitWeeks: HabitWeekRow[]; checkins: CheckinRow[]; feelings: WeekFeelingRow[] };

/** The couple's weeks, newest first, with what each habit was held to. Check-ins only for the last two: older weeks have their counts. */
export function useWeeks() {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.weeks, coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<WeekRows> => {
      const found = await supabase.from('weeks').select('*').eq('couple_id', coupleId!).order('week_start', { ascending: false }).limit(WEEKS);
      if (found.error) throw found.error;
      const weeks = (found.data ?? []) as WeekRow[];
      const since = (weeks[1] ?? weeks[0])?.week_start;
      if (!since) return { weeks: [], habitWeeks: [], checkins: [], feelings: [] };
      const ids = weeks.map((w) => w.id);
      // Someone who left another couple can still read its rows, so pick this couple's habits.
      const habits = await supabase.from('habits').select('id').eq('couple_id', coupleId!);
      if (habits.error) throw habits.error;
      const [habitWeeks, checkins, feelings] = await Promise.all([
        supabase.from('habit_weeks').select('*').in('week_id', ids),
        supabase.from('checkins').select('*').in('habit_id', (habits.data ?? []).map((h) => h.id)).gte('local_date', since),
        supabase.from('week_feelings').select('*').in('week_id', ids),
      ]);
      for (const r of [habitWeeks, checkins, feelings]) if (r.error) throw r.error;
      return {
        weeks,
        habitWeeks: (habitWeeks.data ?? []) as HabitWeekRow[],
        checkins: (checkins.data ?? []) as CheckinRow[],
        feelings: (feelings.data ?? []) as WeekFeelingRow[],
      };
    },
  });
}
