import { fireEvent, render, screen } from '@testing-library/react-native';
import { copy } from '../../src/copy';
import { JarTab } from '../../src/screens/jar';
import { jarRow, ME, SAM } from '../../test-rows';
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

const t = copy.jar;
const open = () => render(<Providers><JarTab /></Providers>);

test('nothing owed', async () => {
  world.jar = [jarRow({ status: 'done' })];
  await open();
  expect(screen.getByText('Nothing owed')).toBeTruthy();
  await goes(copy.favours.title, '/favours');
  await goes(t.look, '/favours');
});

test('alone', async () => {
  world.partner = null;
  await open();
  expect(screen.getByText('The Jar takes two')).toBeTruthy();
  expect(screen.queryByRole('button', { name: copy.favours.title })).toBeNull();
  await goes(copy.inviteAction, '/onboarding/invite');
});

test('with favours in it: a tap reads the next one', async () => {
  world.jar = [jarRow(), jarRow({ id: 'j2', owed_by: SAM, owed_to: ME, favour: { title: 'A long walk' } })];
  await open();
  expect(screen.getByText('From you')).toBeTruthy();
  await press(t.holds(2));
  expect(screen.getByText('From Sam')).toBeTruthy();
  await press(t.holds(2));
  expect(screen.getByText('From you')).toBeTruthy();
});

test('three taps read all three', async () => {
  world.jar = ['One', 'Two', 'Three'].map((title, i) => jarRow({ id: `j${i}`, favour: { title } }));
  await open();
  for (const next of ['Two', 'Three', 'One']) {
    await press(t.holds(3));
    expect(screen.getByRole('text', { name: next })).toBeTruthy();
  }
});

test('not loaded', async () => {
  world.loading = ['jar'];
  world.failing = ['jar'];
  await open();
  await press(copy.errors.retry);
  expect(world.refetch).toHaveBeenCalledTimes(1);
});
