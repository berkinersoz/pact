import { useQueryClient } from '@tanstack/react-query';
import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useCouple, useDreams, useHabitOffers, useHabits, useMe } from './queries';

const EVERY = 15_000;

/**
 * Keeps two phones side by side in step. While you wait for each other (to join, to send a Dream, to answer one, to seal a habit)
 * it looks every 15 seconds. Otherwise what is old is read again when you change tabs or come back to the app.
 */
export function useFollow(): void {
  const partner = !!useCouple().data?.partner;
  const agreed = !!useDreams().data?.dreams.some((d) => d.status === 'active');
  useCouple({ refetchInterval: partner ? false : EVERY });
  useDreams({ refetchInterval: partner && !agreed ? EVERY : false });
  const me = useMe().data?.userId;
  const offers = useHabitOffers().data;
  const asked = partner && !!offers?.some((o) => o.status === 'open' && o.from_user === me);
  useHabits({ refetchInterval: asked ? EVERY : false });
  useHabitOffers({ refetchInterval: asked ? EVERY : false });

  const client = useQueryClient();
  const path = usePathname();
  const last = useRef(path);
  useEffect(() => {
    if (last.current === path) return;
    last.current = path;
    void client.refetchQueries({ type: 'active', stale: true });
  }, [path, client]);
}
