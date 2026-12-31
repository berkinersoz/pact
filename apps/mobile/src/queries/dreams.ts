import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../supabase';
import type { DreamOfferRow, DreamRow, HabitRow } from '../types';
import { useCouple } from './couple';
import { queryKeys } from './keys';

export type DreamRows = { dreams: DreamRow[]; offers: DreamOfferRow[] };

async function readDreams(coupleId: string): Promise<DreamRows> {
  const dreams = await supabase.from('dreams').select('*').eq('couple_id', coupleId).order('created_at', { ascending: false });
  if (dreams.error) throw dreams.error;
  const rows = (dreams.data ?? []) as DreamRow[];
  if (rows.length === 0) return { dreams: [], offers: [] };
  const offers = await supabase.from('dream_offers').select('*').in('dream_id', rows.map((d) => d.id)).order('sent_at', { ascending: false });
  if (offers.error) throw offers.error;
  return { dreams: rows, offers: (offers.data ?? []) as DreamOfferRow[] };
}

/** Every Dream of the current couple, with the versions sent back and forth. Newest first. */
export function useDreams(options: { refetchInterval?: number | false } = {}) {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.dreams, coupleId],
    enabled: !!coupleId,
    refetchInterval: options.refetchInterval,
    queryFn: () => readDreams(coupleId!),
  });
}

/** Reads the Dreams now, to see what your partner did before you save over it. Fails without a connection. */
export function useFreshDreams(): () => Promise<DreamRows> {
  const client = useQueryClient();
  const coupleId = useCouple().data?.couple.id;
  return () => client.fetchQuery({ queryKey: [...queryKeys.dreams, coupleId], queryFn: () => readDreams(coupleId!), staleTime: 0, retry: false });
}

/** Every habit of the current couple, in the order they were made. */
export function useHabits() {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.habits, coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<HabitRow[]> => {
      const { data, error } = await supabase.from('habits').select('*').eq('couple_id', coupleId!).order('created_at');
      if (error) throw error;
      return (data ?? []) as HabitRow[];
    },
  });
}
