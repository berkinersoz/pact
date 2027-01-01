// What the reading hooks return in screen tests. Change `world` before rendering, or call `redraw` after.
import { coupleRow, habitRow, ME, memberRow, SAM, weekRow } from './test-rows';
import type { DreamRows, HabitHistory, JarEntry, WeekRows } from './src/queries';
import type { CoupleRow, FavourRow, HabitOfferRow, HabitRow, MemberRow } from './src/types';

type World = {
  couple: CoupleRow | null; partner: MemberRow | null; me: MemberRow | null;
  dreams: DreamRows; habits: HabitRow[]; habitOffers: HabitOfferRow[]; history: HabitHistory; weeks: WeekRows; favours: FavourRow[]; jar: JarEntry[]; email: string;
  /** The names of hooks that have nothing yet, and of those whose last load failed. */
  left: string | null;
  loading: string[]; failing: string[]; refetch: jest.Mock;
};
export const world = {} as World;

export function resetWorld(o: Partial<World> = {}) {
  Object.assign(world, {
    couple: coupleRow(), me: memberRow(), partner: memberRow({ user_id: SAM, display_name: 'Sam' }),
    dreams: { dreams: [], offers: [] }, habits: [habitRow()], habitOffers: [], history: { total: 0, days: [], kept: 0, weeks: 0 }, favours: [], jar: [], email: 'alex@example.com', left: null,
    weeks: { weeks: [weekRow()], habitWeeks: [], checkins: [], feelings: [] },
    loading: [], failing: [], refetch: jest.fn(),
  } satisfies World, o);
}

const q = (name: string, data: () => unknown) => () => ({
  data: world.loading.includes(name) ? undefined : data(),
  isError: world.failing.includes(name), isPending: world.loading.includes(name), refetch: world.refetch,
});

/** For `jest.mock('../../src/queries', ...)`: real keys and writes, reads from `world`. */
export const queriesWith = (actual: object) => ({
  ...actual,
  useMe: q('me', () => ({ userId: ME, email: world.email, member: world.me })),
  useCouple: q('couple', () => world.couple && { couple: world.couple, partner: world.partner, members: [world.me, world.partner].filter(Boolean) }),
  useDreams: q('dreams', () => world.dreams),
  useFreshDreams: () => async () => world.dreams,
  useHabits: q('habits', () => world.habits),
  useFreshHabits: () => async () => world.habits,
  useHabitOffers: q('habitOffers', () => world.habitOffers),
  useFreshHabitOffers: () => async () => world.habitOffers,
  useHabitHistory: q('history', () => world.history),
  useWeeks: q('weeks', () => world.weeks),
  useLeftPartner: q('left', () => world.left),
  useJar: q('jar', () => world.jar),
  useFavours: q('favours', () => world.favours),
});
