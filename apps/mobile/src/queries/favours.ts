import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supabase';
import type { FavourRow } from '../types';
import { useCouple } from './couple';
import { queryKeys } from './keys';

/** Every favour of the current couple, approved or not, so the menu can show who said yes. */
export function useFavours() {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.favours, coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<FavourRow[]> => {
      const { data, error } = await supabase.from('favours').select('*').eq('couple_id', coupleId!).order('title');
      if (error) throw error;
      return (data ?? []) as FavourRow[];
    },
  });
}
