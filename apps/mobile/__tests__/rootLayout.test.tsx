import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Text } from 'react-native';
import RootLayout from '../app/_layout';

// The root guard end to end: real expo-router, mocked session and reads.
let mockSession: { user: { id: string } } | null = null;
let mockMe: { userId: string; member: object | null } | null = null;
let mockSeason: object | null = null;
let mockPending: string | null = null;
let mockPartner: object | null = { user_id: 'u2' };

jest.mock('../src/auth', () => ({ useSession: () => ({ session: mockSession, loading: false }) }));
jest.mock('../src/queries', () => {
  const ok = (data: unknown) => ({ data, isSuccess: true, isError: false, refetch: jest.fn() });
  return {
    useMe: () => ok(mockMe),
    useSeason: () => ok(mockSeason),
    usePendingInvite: () => ok(mockPending),
    useCouple: () => ok(mockMe?.member ? { partner: mockPartner } : null),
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
  'dream/new': screenStub('dream-new'),
  '(tabs)/week': screenStub('week'),
};

beforeEach(() => {
  mockSession = null;
  mockMe = null;
  mockSeason = null;
  mockPending = null;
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

test('no active season goes to dream/new', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/dream/new'));
});

test('a ready couple lands on the week tab', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockSeason = { id: 's1', status: 'active' };
  await renderRouter(routes, { initialUrl: '/sign-in' });
  await waitFor(() => expect(screen).toHavePathname('/week'));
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

test('a couple without a partner goes to the invite screen', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockPartner = null;
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/onboarding/invite'));
});

test('a solo couple with a pending invite goes to join', async () => {
  mockSession = { user: { id: 'u1' } };
  mockMe = { userId: 'u1', member: { couple_id: 'c1' } };
  mockPartner = null;
  mockPending = 'ABCDEFGH';
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/onboarding/join'));
});
