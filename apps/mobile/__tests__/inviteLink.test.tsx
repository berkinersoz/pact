import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, waitFor } from '@testing-library/react-native';
import InviteLink from '../app/i/[code]';
import { PENDING_INVITE_KEY } from '../src/invite';

const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ replace: mockReplace }),
}));
let mockSession: unknown = null;
jest.mock('../src/auth', () => ({ useSession: () => ({ session: mockSession, loading: false }) }));

beforeEach(async () => {
  mockReplace.mockReset();
  await AsyncStorage.clear();
});

test('signed out: stores the code and goes to sign-in', async () => {
  mockParams = { code: 'abcd efgh' };
  mockSession = null;
  await render(<InviteLink />);
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/sign-in'));
  expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBe('ABCDEFGH');
});

test('signed in: stores the code and goes straight to join', async () => {
  mockParams = { code: 'ABCDEFGH' };
  mockSession = { access_token: 't' };
  await render(<InviteLink />);
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/join?code=ABCDEFGH'));
  expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBe('ABCDEFGH');
});
