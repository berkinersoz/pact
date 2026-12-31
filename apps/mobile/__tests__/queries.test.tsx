import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { queryKeys, useApiMutation } from '../src/queries';
import { flushQueryUpdates } from '../test-utils';

afterEach(flushQueryUpdates);

jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../src/api', () => ({
  ...jest.requireActual('../src/api'),
  api: jest.fn(async () => ({ coupleId: 'c1' })),
}));
const { api } = jest.requireMock('../src/api');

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

test('a refusal because your partner was faster reloads, any other failure does not', async () => {
  const { ApiFailure } = jest.requireActual('../src/api');
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = await renderHook(() => useApiMutation('agreeDream'), { wrapper });
  api.mockRejectedValueOnce(new ApiFailure('network', 'x')).mockRejectedValueOnce(new ApiFailure('changed', 'x'));
  await act(async () => { await result.current.mutateAsync({}).catch(() => {}); });
  expect(invalidate).not.toHaveBeenCalled();
  await act(async () => { await result.current.mutateAsync({}).catch(() => {}); });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.dreams });
});

test.each(['not_found', 'partner_missing', 'dream_exists', 'not_in_couple', 'invalid_input'])('%s also reads again who you are with', async (code) => {
  const { ApiFailure } = jest.requireActual('../src/api');
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  const invalidate = jest.spyOn(client, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const { result } = await renderHook(() => useApiMutation('agreeDream'), { wrapper });
  api.mockRejectedValueOnce(new ApiFailure(code, 'x'));
  await act(async () => { await result.current.mutateAsync({}).catch(() => {}); });
  for (const queryKey of [queryKeys.dreams, queryKeys.me, queryKeys.couple]) expect(invalidate).toHaveBeenCalledWith({ queryKey });
});
