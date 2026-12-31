import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCouple, useDreams, useFavours, useHabitHistory, useHabitOffers, useHabits, useLeftPartner, usePairedSeen, useWeeks } from '../src/queries';
import type { CoupleRow } from '../src/types';
import { flushQueryUpdates } from '../test-utils';

afterEach(flushQueryUpdates);

type Row = Record<string, unknown>;
const mockDb: Record<string, Row[]> = {};
function mockBuilder(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  const rows = () => (mockDb[table] ?? []).filter((r) => filters.every((f) => f(r)));
  let head = false;
  const b: Record<string, unknown> = {
    select: (_: string, o?: { head?: boolean }) => { head = !!o?.head; return b; },
    not: (c: string, _: string, v: unknown) => (filters.push((r) => r[c] !== v), b),
    order: () => b,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), b),
    is: (c: string, v: unknown) => (filters.push((r) => r[c] === v), b),
    in: (c: string, v: unknown[]) => (filters.push((r) => v.includes(r[c])), b),
    gte: (c: string, v: string) => (filters.push((r) => (r[c] as string) >= v), b),
    limit: () => b,
    maybeSingle: async () =>
      rows().length > 1 ? { data: null, error: new Error('more than one row') } : { data: rows()[0] ?? null, error: null },
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve({ data: head ? null : rows(), count: rows().length, error: null }).then(res, rej),
  };
  return b;
}
jest.mock('../src/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: null } } } }) },
    from: (t: string) => mockBuilder(t),
  },
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>{children}</QueryClientProvider>
);

// Someone who left a couple can still read that couple's rows, so the current one has to be picked out.
beforeEach(() => {
  Object.assign(mockDb, {
    couples: [{ id: 'old', ended_at: '2027-01-06T09:00:00Z' }, { id: 'now', ended_at: null }],
    members: [{ user_id: 'u1', couple_id: 'now', display_name: 'Sam' }],
    favours: [{ id: 'f-old', couple_id: 'old', title: 'Tea' }, { id: 'f-now', couple_id: 'now', title: 'Cake' }],
  });
});

test('useCouple returns the current couple, not an archived one', async () => {
  const { result } = await renderHook(() => useCouple(), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.couple.id).toBe('now');
  expect(result.current.data?.partner).toBeNull();
});

test('useFavours returns only the current couple’s menu', async () => {
  const { result } = await renderHook(() => useFavours(), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.map((f) => f.id)).toEqual(['f-now']);
});

test('storage that can’t be read never locks anyone out behind the paired screen', async () => {
  jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('disk'));
  const { result } = await renderHook(() => usePairedSeen('now'), { wrapper });
  await waitFor(() => expect(result.current.data).toBe(true));
});

describe('the game’s rows', () => {
  beforeEach(() => {
    Object.assign(mockDb, {
      dreams: [{ id: 'd-old', couple_id: 'old' }, { id: 'd-now', couple_id: 'now' }],
      dream_offers: [{ id: 'o-old', dream_id: 'd-old' }, { id: 'o-now', dream_id: 'd-now' }],
      habits: [{ id: 'h-old', couple_id: 'old' }, { id: 'h-now', couple_id: 'now' }],
      weeks: [{ id: 'w3', couple_id: 'now', week_start: '2026-12-28' }, { id: 'w2', couple_id: 'now', week_start: '2026-12-21' },
        { id: 'w1', couple_id: 'now', week_start: '2026-12-14' }, { id: 'w-old', couple_id: 'old', week_start: '2026-12-28' }],
      habit_weeks: [{ week_id: 'w3' }, { week_id: 'w1' }, { week_id: 'w-old' }],
      week_feelings: [{ week_id: 'w2' }, { week_id: 'w-old' }],
      checkins: ['2026-12-28', '2026-12-21', '2026-12-15'].map((local_date) => ({ habit_id: 'h-now', local_date }))
        .concat({ habit_id: 'h-old', local_date: '2026-12-28' }),
    });
  });

  test('Dreams and habits are the current couple’s', async () => {
    const dreams = await renderHook(() => useDreams(), { wrapper });
    await waitFor(() => expect(dreams.result.current.data).toEqual({ dreams: [mockDb.dreams![1]], offers: [mockDb.dream_offers![1]] }));
    const habits = await renderHook(() => useHabits(), { wrapper });
    await waitFor(() => expect(habits.result.current.data).toEqual([mockDb.habits![1]]));
  });

  test('versions of habits, for the current couple’s habits', async () => {
    Object.assign(mockDb, { habit_offers: [{ id: 'x-old', habit_id: 'h-old' }, { id: 'x-now', habit_id: 'h-now' }] });
    const { result } = await renderHook(() => useHabitOffers(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual([{ id: 'x-now', habit_id: 'h-now' }]));
  });

  test('a habit’s history: the total counts more than what is listed, and the running week isn’t judged', async () => {
    mockDb.habit_weeks = [true, true, false, null].map((kept) => ({ habit_id: 'h-now', kept })).concat({ habit_id: 'h-old', kept: true });
    const { result } = await renderHook(() => useHabitHistory('h-now', '2026-12-20'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ total: 3, days: ['2026-12-28', '2026-12-21'], kept: 2, weeks: 3 }));
  });

  test('weeks come whole; check-ins only for the last two, which are all a screen shows', async () => {
    const { result } = await renderHook(() => useWeeks(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const d = result.current.data!;
    expect(d.weeks.map((w) => w.id)).toEqual(['w3', 'w2', 'w1']);
    expect(d.habitWeeks.map((w) => w.week_id)).toEqual(['w3', 'w1']);
    expect(d.feelings.map((w) => w.week_id)).toEqual(['w2']);
    expect(d.checkins).toEqual([{ habit_id: 'h-now', local_date: '2026-12-28' }, { habit_id: 'h-now', local_date: '2026-12-21' }]);
  });

  test('a couple without weeks has none of the rest', async () => {
    mockDb.weeks = [];
    const { result } = await renderHook(() => useWeeks(), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ weeks: [], habitWeeks: [], checkins: [], feelings: [] }));
  });
});

test('the partner who left is the one from this couple’s beginning, not an earlier one', async () => {
  const mine = { user_id: 'u1', display_name: 'Me', left_at: '2027-01-06T09:00:00Z' };
  const earlier = { user_id: 'u9', display_name: 'Earlier', left_at: '2026-05-01T09:00:00Z' };
  const now = { id: 'now', created_at: '2027-01-06T09:00:00Z' } as CoupleRow;
  mockDb.past_members = [mine, earlier];
  const gone = await renderHook(() => useLeftPartner(now, true), { wrapper });
  await waitFor(() => expect(gone.result.current.isSuccess).toBe(true));
  expect(gone.result.current.data).toBeNull();
  mockDb.past_members = [mine, earlier, { user_id: 'u2', display_name: 'Sam', left_at: '2027-01-06T09:00:00Z' }];
  const left = await renderHook(() => useLeftPartner(now, true), { wrapper });
  await waitFor(() => expect(left.result.current.data).toBe('Sam'));
});
