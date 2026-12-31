import { fireEvent, render, screen } from '@testing-library/react-native';
import { copy } from '../../src/copy';
import { Today } from '../../src/screens/today';
import { dreamRow, offerRow, SAM } from '../../test-rows';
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

const open = () => render(<Providers><Today /></Providers>);

test('alone: the invite card', async () => {
  world.partner = null;
  world.dreams = { dreams: [dreamRow({ status: 'saved' })], offers: [] };
  await open();
  await goes(copy.inviteCard.title, '/onboarding/invite');
  expect(screen.queryByRole('button', { name: /Lisbon/ })).toBeNull();
});

test('no Dream yet', async () => {
  await open();
  await goes(copy.dream.choose, '/dream/new');
});

test.each([
  [/^A weekend in Lisbon, .*8/, dreamRow(), []],
  [/^A weekend in Lisbon, .*Sam/, dreamRow({ status: 'waiting', created_by: SAM }), [offerRow({ from_user: SAM })]],
])('the Dream card: %s', async (name, dream, offers) => {
  world.dreams = { dreams: [dream], offers };
  await open();
  await press(name);
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(tabs)/dream');
});
