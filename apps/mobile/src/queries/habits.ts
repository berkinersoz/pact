import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import type { HabitOfferRow, HabitRow } from '../types';
import { useCouple } from './couple';
import { queryKeys } from './keys';

type Options = { refetchInterval?: number | false };

async function readHabits(coupleId: string): Promise<HabitRow[]> {
  const { data, error } = await supabase.from('habits').select('*').eq('couple_id', coupleId).order('created_at');
  if (error) throw error;
  return (data ?? []) as HabitRow[];
}

/** Every habit of the current couple, in the order they were made. */
export function useHabits(options: Options = {}) {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.habits, coupleId],
    enabled: !!coupleId,
    refetchInterval: options.refetchInterval,
    queryFn: () => readHabits(coupleId!),
  });
}

/** Reads the habits now, to see whether one you sent arrived. Fails without a connection. */
export function useFreshHabits(): () => Promise<HabitRow[]> {
  const client = useQueryClient();
  const coupleId = useCouple().data?.couple.id;
  return () => client.fetchQuery({ queryKey: [...queryKeys.habits, coupleId], queryFn: () => readHabits(coupleId!), staleTime: 0, retry: false });
}

async function readOffers(coupleId: string): Promise<HabitOfferRow[]> {
  const habits = await supabase.from('habits').select('id').eq('couple_id', coupleId);
  if (habits.error) throw habits.error;
  const ids = (habits.data ?? []).map((h) => h.id);
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from('habit_offers').select('*').in('habit_id', ids).order('sent_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as HabitOfferRow[];
}

/** Every version of the current couple's habits that went back and forth, newest first. */
export function useHabitOffers(options: Options = {}) {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.habits, coupleId, 'offers'],
    enabled: !!coupleId,
    refetchInterval: options.refetchInterval,
    queryFn: () => readOffers(coupleId!),
  });
}

export function useFreshHabitOffers(): () => Promise<HabitOfferRow[]> {
  const client = useQueryClient();
  const coupleId = useCouple().data?.couple.id;
  return () => client.fetchQuery({ queryKey: [...queryKeys.habits, coupleId, 'offers'], queryFn: () => readOffers(coupleId!), staleTime: 0, retry: false });
}

/** `days` begin at the date asked for; `total` counts every one. `kept` of `weeks`, without the running one. */
export type HabitHistory = { total: number; days: string[]; kept: number; weeks: number };

/** One habit since it began. Kept with the weeks, because a check-in changes it. */
export function useHabitHistory(habitId: string, since: string) {
  return useQuery({
    queryKey: [...queryKeys.weeks, 'history', habitId, since],
    queryFn: async (): Promise<HabitHistory> => {
      const [total, days, weeks] = await Promise.all([
        supabase.from('checkins').select('id', { count: 'exact', head: true }).eq('habit_id', habitId),
        supabase.from('checkins').select('local_date').eq('habit_id', habitId).gte('local_date', since),
        supabase.from('habit_weeks').select('kept').eq('habit_id', habitId).not('kept', 'is', null),
      ]);
      for (const r of [total, days, weeks]) if (r.error) throw r.error;
      return {
        total: total.count ?? 0,
        days: (days.data ?? []).map((d) => d.local_date as string),
        kept: (weeks.data ?? []).filter((w) => w.kept).length,
        weeks: (weeks.data ?? []).length,
      };
    },
  });
}
