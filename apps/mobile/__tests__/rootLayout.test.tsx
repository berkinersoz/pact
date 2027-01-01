import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { act } from '@testing-library/react-native';
import { useFonts } from 'expo-font';
import { router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Text } from 'react-native';
import RootLayout from '../app/_layout';
import { copy } from '../src/copy';
import { readPendingInvite, savePendingInvite } from '../src/invite';

// The root guard end to end: real expo-router, mocked session and reads.
let mockSession: { user: { id: string } } | null = null;
let mockMe: { userId: string; member: object | null } | null = null;
let mockPending: string | null = null;
let mockPartner: object | null = { user_id: 'u2' };
let mockSeen = true;
let mockFailing = false;
let mockFonts: [boolean, Error | null] = [true, null];
let mockFontsFinish = () => {};

jest.mock('expo-font', () => ({
  ...jest.requireActual('expo-font'),
  useFonts: jest.fn(() => {
    const [, redraw] = require('react').useState(0);
    mockFontsFinish = () => {
      mockFonts = [true, null];
      redraw(1);
    };
    return mockFonts;
  }),
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('../src/auth', () => ({ useSession: () => ({ session: mockSession, loading: false }) }));
jest.mock('../src/queries', () => {
  // A failed refresh keeps what was there, as TanStack Query does.
  const ok = (data: unknown) => ({ data, isSuccess: !mockFailing, isError: mockFailing, refetch: jest.fn() });
  return {
    queryKeys: { pendingInvite: ['pendingInvite'] },
    useMe: () => ok(mockMe),
    usePendingInvite: () => ok(mockPending),
    useCouple: () => ok(mockMe?.member ? { couple: { id: 'c1' }, partner: mockPartner } : null),
    usePairedSeen: () => ok(mockSeen),
  };
});

const screenStub = (name: string) => () => <Text>{name}</Text>;
const routes = {
  _layout: RootLayout,
  index: screenStub('index'),
  'sign-in': screenStub('sign-in'),
  'i/[code]': screenStub('invite'),
  'onboarding/index': screenStub('onboarding'),
  'onboarding/join': screenStub('join'),
  'onboarding/invite': screenStub('invite-screen'),
  'onboarding/paired': screenStub('paired'),
  'dream/list': screenStub('list'),
  'dream/counting': screenStub('counting'),
  favours: screenStub('favours'),
  'settings/account': screenStub('account'),
  'settings/leave': screenStub('leave'),
  'settings/delete': screenStub('delete'),
  'day/[date]': screenStub('day'),
  'habit/rest': screenStub('habit-rest'),
  'habit/end': screenStub('habit-end'),
  'habit/done': screenStub('habit-done'),
  '(tabs)/today': screenStub('today'),
};

beforeEach(() => {
  mockFonts = [true, null];
  jest.mocked(SplashScreen.hideAsync).mockClear();
  jest.mocked(useFonts).mockClear();
  mockSession = null;
  mockMe = null;
  mockPending = null;
  mockFailing = false;
  mockSeen = true;
  mockPartner = { user_id: 'u2' };
});

test('no session goes to sign-in', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
});

test('no couple goes to onboarding', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: null };
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/onboarding'));
});

test('no couple with a pending invite goes to join', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: null };
  mockPending = 'ABCDEFGH';
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/onboarding/join'));
  expect(screen).toHaveSearchParams({ code: 'ABCDEFGH' });
});

test('a ready couple lands on Today', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  await renderRouter(routes, { initialUrl: '/sign-in' });
  await waitFor(() => expect(screen).toHavePathname('/today'));
});

test('cached rows from before sign-in do not route', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = null; // still the signed-out cache
  await renderRouter(routes, { initialUrl: '/' });
  expect(screen).toHavePathname('/');
});

test('the invite link is left alone', async () => {
  await renderRouter(routes, { initialUrl: '/i/ABCDEFGH' });
  expect(screen.getByText('invite')).toBeTruthy();
  expect(screen).toHavePathname('/i/ABCDEFGH');
});

test('someone alone lands on Today too', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockPartner = null;
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/today'));
});

test('a partner who has just joined opens the paired screen once', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockSeen = false;
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/onboarding/paired'));
});

test('a solo couple with a pending invite goes to join', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockPartner = null;
  mockPending = 'ABCDEFGH';
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/onboarding/join'));
});

test('the splash screen stays until the fonts are ready', async () => {
  mockFonts = [false, null];
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
});

test('it goes away when the fonts finish last', async () => {
  mockFonts = [false, null];
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  await act(async () => mockFontsFinish());
  await waitFor(() => expect(SplashScreen.hideAsync).toHaveBeenCalled());
});

test.each<[string, [boolean, Error | null]]>([
  ['they are ready', [true, null]],
  ['one of them cannot load', [false, new Error('no file')]],
])('the splash screen goes away when %s', async (_name, fonts) => {
  mockFonts = fonts;
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(SplashScreen.hideAsync).toHaveBeenCalled());
});

test('loads exactly the four font files the design uses', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  expect(Object.keys(jest.mocked(useFonts).mock.calls[0]?.[0] ?? {}).sort()).toEqual([
    'Inter_400Regular', 'Inter_600SemiBold', 'Newsreader_300Light', 'Newsreader_400Regular',
  ]);
});

test('after leaving, nothing of the old couple is left to go back to', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  const view = await renderRouter(routes, { initialUrl: '/today' });
  await act(async () => { router.push('/settings/account' as never); });
  await act(async () => { router.push('/settings/leave' as never); });
  expect(screen).toHavePathname('/settings/leave');
  mockMe = { userId: 'u1', member: null };
  await act(async () => { router.setParams({ again: '1' }); });
  await waitFor(() => expect(screen).toHavePathname('/onboarding'));
  expect(router.canGoBack()).toBe(false);
  await view.unmount();
});

test('a failed refresh covers nothing that can still be read', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockFailing = true;
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/today'));
  expect(screen.queryByRole('button', { name: copy.errors.retry })).toBeNull();
});

test('a first load that fails says so', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = undefined as never;
  mockFailing = true;
  await renderRouter(routes, { initialUrl: '/' });
  expect(await screen.findByRole('button', { name: copy.errors.retry })).toBeTruthy();
});

test('an old invite opened while paired is forgotten, so it can’t open later', async () => {
  await savePendingInvite('ABCDEFGH');
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockPending = 'ABCDEFGH';
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/today'));
  await act(async () => {});
  expect(await readPendingInvite()).toBeNull();
});
