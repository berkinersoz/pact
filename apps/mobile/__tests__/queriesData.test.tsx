import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCouple, useFavours, usePairedSeen } from '../src/queries';
import { flushQueryUpdates } from '../test-utils';

afterEach(flushQueryUpdates);

type Row = Record<string, unknown>;
const mockDb: Record<string, Row[]> = {};
function mockBuilder(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  const rows = () => (mockDb[table] ?? []).filter((r) => filters.every((f) => f(r)));
  const b: Record<string, unknown> = {
    select: () => b,
    order: () => b,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), b),
    is: (c: string, v: unknown) => (filters.push((r) => r[c] === v), b),
    maybeSingle: async () =>
      rows().length > 1 ? { data: null, error: new Error('more than one row') } : { data: rows()[0] ?? null, error: null },
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve({ data: rows(), error: null }).then(res, rej),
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
