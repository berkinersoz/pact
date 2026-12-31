import { useQuery } from '@tanstack/react-query';
import { supabase } from './supabase';

const HOUR = 3600;
const RENEW = 50 * 60_000;

/** An address for a private photo. It works for an hour, is renewed before that, and lives in memory only. */
export function usePhotoUrl(path: string | null): string | null {
  const { data } = useQuery({
    queryKey: ['photoUrl', path],
    enabled: path !== null,
    staleTime: RENEW,
    refetchInterval: RENEW,
    queryFn: async (): Promise<string> => {
      const { data: signed, error } = await supabase.storage.from('proofs').createSignedUrl(path!, HOUR);
      if (error) throw error;
      return signed.signedUrl;
    },
  });
  return path === null ? null : (data ?? null);
}
