import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { pickCurrentPact, pickWeekView, queryKeys, useApiMutation } from '../src/queries';
import type { PactRow } from '../src/types';
import { flushQueryUpdates } from '../test-utils';

afterEach(flushQueryUpdates);

jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../src/api', () => ({
  ...jest.requireActual('../src/api'),
  api: jest.fn(async () => ({ coupleId: 'c1' })),
}));
const { api } = jest.requireMock('../src/api');

function pact(week_start: string, status: PactRow['status']): PactRow {
  return {
    id: `p-${week_start}`, couple_id: 'c1', season_id: 's1', week_start, status, revision: 0,
    activation_date: null, signed_by: [], settle_confirmed_by: [], settle_opens_at: '', finalize_at: '',
    stamp: null, settled_at: null, created_at: '',
  };
}

describe('pickCurrentPact', () => {
  test("picks the pact whose 7 dates contain today", () => {
    const pacts = [pact('2026-12-01', 'settled'), pact('2026-12-08', 'active'), pact('2026-12-15', 'draft')];
    expect(pickCurrentPact(pacts, '2026-12-14')?.week_start).toBe('2026-12-08');
    expect(pickCurrentPact(pacts, '2026-12-08')?.week_start).toBe('2026-12-08');
  });
  test('else the next draft', () => {
    const pacts = [pact('2026-12-22', 'draft'), pact('2026-12-01', 'settled'), pact('2026-12-15', 'draft')];
    expect(pickCurrentPact(pacts, '2026-12-10')?.week_start).toBe('2026-12-15');
  });
  test('else null', () => {
    expect(pickCurrentPact([pact('2026-12-01', 'settled')], '2026-12-10')).toBeNull();
    expect(pickCurrentPact([], '2026-12-10')).toBeNull();
  });
});

test('a mutation calls api() then invalidates the matching keys', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = await renderHook(() => useApiMutation('createCouple'), { wrapper });

  await act(async () => {
    await result.current.mutateAsync({ timezone: 'Europe/London', displayName: 'Sam' });
  });

  expect(api).toHaveBeenCalledWith('createCouple', { timezone: 'Europe/London', displayName: 'Sam' });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.me }));
  expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.couple });
});

describe('pickWeekView', () => {
  const at = (iso: string) => Date.parse(iso);
  const withWindow = (p: PactRow, opens: string, finalizes: string): PactRow => ({ ...p, settle_opens_at: opens, finalize_at: finalizes });

  test('an active pact whose week ended but whose settle window is open is "settling"', () => {
    const last = withWindow(pact('2026-12-07', 'active'), '2026-12-13T18:00:00Z', '2026-12-14T12:00:00Z');
    const v = pickWeekView([last], '2026-12-14', at('2026-12-14T00:30:00Z'));
    expect(v.settling?.id).toBe(last.id);
    expect(v.current).toBeNull();
    expect(pickWeekView([last], '2026-12-14', at('2026-12-14T12:00:00Z')).settling).toBeNull();
  });

  test('a settled or settling current week asks for next week, or shows its draft', () => {
    const settled = pact('2026-12-08', 'settled');
    expect(pickWeekView([settled], '2026-12-14', 0).needsNextSetup).toBe(true);
    const draft = pact('2026-12-15', 'draft');
    const v = pickWeekView([settled, draft], '2026-12-14', 0);
    expect([v.needsNextSetup, v.nextDraft?.id]).toEqual([false, draft.id]);
    const open = withWindow(pact('2026-12-08', 'active'), '2026-12-13T18:00:00Z', '2026-12-14T12:00:00Z');
    expect(pickWeekView([open], '2026-12-13', at('2026-12-13T19:00:00Z')).needsNextSetup).toBe(true);
    expect(pickWeekView([open], '2026-12-13', at('2026-12-13T12:00:00Z')).needsNextSetup).toBe(false);
  });
});
