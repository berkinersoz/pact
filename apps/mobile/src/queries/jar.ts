import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import type { JarEntryRow } from '../types';
import { useCouple } from './couple';
import { queryKeys } from './keys';

export type JarEntry = JarEntryRow & { favour: { title: string } | null };

/** Every favour in the couple's Jar, owed and done, newest first. */
export function useJar() {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.jar, coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<JarEntry[]> => {
      const { data, error } = await supabase.from('jar_entries').select('*, favour:favours(title)').eq('couple_id', coupleId!).order('created_at', { ascending: false });
      if (error) throw error;
      return (data ?? []) as JarEntry[];
    },
  });
}
