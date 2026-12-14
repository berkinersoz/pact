import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import { localDate } from '@pact/core';
import type { ReactNode } from 'react';
import { useHistory, useSetupPact } from '../src/queries';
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
    in: (c: string, vs: unknown[]) => (filters.push((r) => vs.includes(r[c])), b),
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve({ data: rows(), error: null }).then(res, rej),
  };
  return b;
}
jest.mock('../src/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'me@x.io' } } } }) },
    from: (t: string) => mockBuilder(t),
  },
}));

const TZ = 'Europe/London';
const today = localDate(new Date(), TZ);
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const pact = (id: string, week_start: string, status: string): Row => ({ id, week_start, status });
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

beforeEach(() => {
  Object.keys(mockDb).forEach((k) => delete mockDb[k]);
  Object.assign(mockDb, {
    couples: [{ id: 'c1', timezone: TZ }],
    members: [{ user_id: 'u1', couple_id: 'c1', display_name: 'Sam', created_at: '1' }],
    commitments: [],
    habits: [],
  });
});

describe('useSetupPact', () => {
  test('ignores a draft whose week has ended, keeps one that has not', async () => {
    mockDb.pacts = [pact('old', shift(today, -14), 'draft')];
    const stale = await renderHook(() => useSetupPact(), { wrapper });
    await waitFor(() => expect(stale.result.current.data).toBeDefined());
    expect(stale.result.current.data!.draft).toBeNull();

    mockDb.pacts = [pact('old', shift(today, -14), 'draft'), pact('live', shift(today, 3), 'draft')];
    const live = await renderHook(() => useSetupPact(), { wrapper });
    await waitFor(() => expect(live.result.current.data).toBeDefined());
    expect(live.result.current.data!.draft?.id).toBe('live');
  });
});

describe('useHistory', () => {
  test('hides settled pacts with no week results (closed drafts)', async () => {
    mockDb.pacts = [pact('closed', shift(today, -14), 'settled'), pact('real', shift(today, -7), 'settled')];
    mockDb.week_results = [{ pact_id: 'real', user_id: 'u1', outcome: 'stamp' }];
    const { result } = await renderHook(() => useHistory(), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data!.map((w) => w.pact.id)).toEqual(['real']);
  });
});
