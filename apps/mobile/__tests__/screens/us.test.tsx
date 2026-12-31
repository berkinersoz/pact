import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { copy } from '../../src/copy';
import { Us } from '../../src/screens/us';
import { memberRow, SAM, weekRow } from '../../test-rows';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: { auth: { signOut: jest.fn(async () => ({})), signInWithPassword: jest.fn(async () => ({ error: null })) } } }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const goes = async (name: string | RegExp, to: string) => { await press(name); expect(mockRouter.push).toHaveBeenLastCalledWith(to); };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  jest.clearAllMocks();
  resetWorld();
  api.mockReset().mockResolvedValue({});
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

const { supabase } = jest.requireMock('../../src/supabase') as { supabase: { auth: { signOut: jest.Mock; signInWithPassword: jest.Mock } } };
const t = copy.us;
const open = () => render(<Providers><Us /></Providers>);
const samSince = (created_at: string) => { world.partner = memberRow({ user_id: SAM, display_name: 'Sam', created_at }); };

test('the two of you, the first week and the settings with their values', async () => {
  samSince('2026-12-31T09:00:00Z');
  world.weeks = { ...world.weeks, weeks: [weekRow()] };
  await open();
  expect(screen.getByRole('header', { name: 'Alex & Sam' })).toBeTruthy();
  expect(screen.getByText('Playing together since today')).toBeTruthy();
  expect(screen.getByText('It settles on Sunday at 18:00. After that, every week you share is kept here.')).toBeTruthy();
  await goes('Settle-up, Sun 18:00', '/settings/schedule');
  await goes('My reminder, 19:00', '/settings/notifications');
  await goes('Notifications, On', '/settings/notifications');
  await goes('Account', '/settings/account');
});

test('a couple without habits has no week yet, but still sees when it will settle', async () => {
  world.weeks = { ...world.weeks, weeks: [] };
  await open();
  expect(screen.getByText(/^It settles on Sunday at 18:00/)).toBeTruthy();
});

test('later: the month the second of you joined', async () => {
  world.me = memberRow({ created_at: '2026-08-01T09:00:00Z' });
  samSince('2026-10-04T09:00:00Z');
  world.weeks = { ...world.weeks, weeks: [weekRow(), weekRow({ id: 'w0', week_start: '2026-12-21', status: 'final' })] };
  await open();
  expect(screen.getByText('Playing together since October')).toBeTruthy();
  expect(screen.getByText(t.thisWeek)).toBeTruthy();
});

test('alone', async () => {
  world.partner = null;
  await open();
  expect(screen.getByText('Alex, for now')).toBeTruthy();
  expect(screen.getByText(t.place)).toBeTruthy();
  await goes(copy.inviteCard.title, '/onboarding/invite');
});

test.each([['Sam', 'Sam has left Pact. Your history is safe.'], [null, 'Your partner has left Pact. Your history is safe.']])('left by %s', async (left, words) => {
  world.partner = null;
  world.left = left;
  world.me = memberRow({ created_at: '2026-08-01T09:00:00Z' });
  await open();
  expect(screen.getByText(words)).toBeTruthy();
});

describe('the demo switch', () => {
  afterEach(() => { delete process.env.EXPO_PUBLIC_DEMO; });
  test('only in demo mode, for a demo partner, in a dev build', async () => {
    const none = async () => {
      const view = await open();
      expect(screen.queryByRole('button', { name: /Demo/ })).toBeNull();
      await view.unmount();
    };
    world.email = 'alex@demo.pact';
    await none();
    process.env.EXPO_PUBLIC_DEMO = '1';
    const g = globalThis as { __DEV__?: boolean };
    g.__DEV__ = false;
    try { await none(); } finally { g.__DEV__ = true; }
    world.email = 'someone@example.com';
    await none();
  });
  test('signs out and in as the other one', async () => {
    process.env.EXPO_PUBLIC_DEMO = '1';
    world.email = 'alex@demo.pact';
    await open();
    await press('Demo: switch to Sam');
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'sam@demo.pact', password: 'pact-demo-1' });
  });
});
