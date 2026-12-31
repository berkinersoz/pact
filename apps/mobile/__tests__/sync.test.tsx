import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { ApiFailure } from '../src/api';
import { useSync } from '../src/useSync';
import { flushQueryUpdates, Providers } from '../test-utils';

jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn(async () => ({})) }));
const { api } = jest.requireMock('../src/api') as { api: jest.Mock };

let now = 1_000_000;
let wake: (state: string) => void = () => {};
beforeEach(() => {
  api.mockClear();
  now += 10_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, fn) => { wake = fn as never; return { remove: jest.fn() }; });
});
afterEach(flushQueryUpdates);

test('it catches up on opening and on each return, at most once a minute', async () => {
  await renderHook(() => useSync('c1'), { wrapper: Providers });
  expect(api).toHaveBeenCalledWith('sync', {});
  await act(async () => wake('active'));
  expect(api).toHaveBeenCalledTimes(1);
  now += 61_000;
  await act(async () => wake('background'));
  expect(api).toHaveBeenCalledTimes(1);
  await act(async () => wake('active'));
  expect(api).toHaveBeenCalledTimes(2);
});

test('a new couple catches up at once; without one there is nothing to catch up', async () => {
  const hook = await renderHook(({ id }: { id: string | null }) => useSync(id), { wrapper: Providers, initialProps: { id: null as string | null } });
  expect(api).not.toHaveBeenCalled();
  await hook.rerender({ id: 'c1' });
  await hook.rerender({ id: 'c2' });
  expect(api).toHaveBeenCalledTimes(2);
});

test('a failure stays quiet', async () => {
  api.mockRejectedValueOnce(new ApiFailure('network', 'x'));
  await renderHook(() => useSync('c1'), { wrapper: Providers });
  await flushQueryUpdates();
  now += 1000;
  await act(async () => wake('active')); // it didn't work, so the next return may try again
  expect(api).toHaveBeenCalledTimes(2);
});
