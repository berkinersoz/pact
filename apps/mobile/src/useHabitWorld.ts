import { useFavours, useHabitOffers } from './queries';
import type { FavourRow, HabitOfferRow } from './types';
import { useDreamWorld, type DreamWorld } from './useDreamWorld';

export type HabitWorld = DreamWorld & { habitOffers: HabitOfferRow[]; favours: FavourRow[] };

/** Everything the habit screens read, once all of it is there. What is on the phone stays when a new load fails. */
export function useHabitWorld(): { world: HabitWorld | null; failed: boolean; stale: boolean; retry: () => void } {
  const base = useDreamWorld();
  const more = [useHabitOffers(), useFavours()] as const;
  const [offers, favours] = more;
  const world = base.world && offers.data && favours.data ? { ...base.world, habitOffers: offers.data, favours: favours.data } : null;
  const failing = base.failed || base.stale || more.some((r) => r.isError);
  return { world, failed: failing && !world, stale: failing && !!world, retry: () => { base.retry(); for (const r of more) if (r.isError) void r.refetch(); } };
}
