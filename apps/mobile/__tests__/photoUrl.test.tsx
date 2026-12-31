import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { usePhotoUrl } from '../src/photoUrl';
import { Providers } from '../test-utils';

const mockSign = jest.fn();
jest.mock('../src/supabase', () => ({ supabase: { storage: { from: (b: string) => ({ createSignedUrl: (p: string, s: number) => mockSign(b, p, s) }) } } }));

beforeEach(() => {
  mockSign.mockReset().mockImplementation(async (_b, p) => ({ data: { signedUrl: `https://x/${p}?${mockSign.mock.calls.length}` }, error: null }));
});
afterEach(() => jest.useRealTimers());

test('signs for an hour, renews before it ends, and keeps nothing on the phone', async () => {
  jest.useFakeTimers();
  const { result } = await renderHook(() => usePhotoUrl('c1/u1/a.jpg'), { wrapper: Providers });
  await waitFor(() => expect(result.current).toBe('https://x/c1/u1/a.jpg?1'));
  expect(mockSign).toHaveBeenCalledWith('proofs', 'c1/u1/a.jpg', 3600);
  await act(async () => { await jest.advanceTimersByTimeAsync(55 * 60_000); });
  expect(result.current).toBe('https://x/c1/u1/a.jpg?2');
  expect(AsyncStorage.setItem).not.toHaveBeenCalled();
});

test('no photo, or one that can’t be signed, is null', async () => {
  const none = await renderHook(() => usePhotoUrl(null), { wrapper: Providers });
  expect(none.result.current).toBeNull();
  expect(mockSign).not.toHaveBeenCalled();
  mockSign.mockResolvedValue({ data: null, error: new Error('gone') });
  const gone = await renderHook(() => usePhotoUrl('c1/u1/b.jpg'), { wrapper: Providers });
  await waitFor(() => expect(mockSign).toHaveBeenCalled());
  expect(gone.result.current).toBeNull();
});
