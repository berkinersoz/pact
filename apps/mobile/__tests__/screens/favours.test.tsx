import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { Favours } from '../../src/screens/favours';
import { favourRow, ME, SAM } from '../../test-rows';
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

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  jest.clearAllMocks();
  resetWorld();
  api.mockReset().mockResolvedValue({});
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

const t = copy.favours;
const open = () => render(<Providers><Favours /></Providers>);
const type = async (v: string) => fireEvent.changeText(screen.getByLabelText(t.ownLabel), v);
beforeEach(() => {
  world.favours = [
    favourRow({ id: 'a', title: 'Breakfast in bed' }), favourRow({ id: 'b', title: 'A long walk', approved_by: [SAM] }),
    favourRow({ id: 'c', title: 'Do the dishes', approved_by: [ME] }), favourRow({ id: 'd', title: 'Pick the film', approved_by: [] }),
    favourRow({ id: 'e', title: 'Gone', removed_by: SAM }),
  ];
});

test('four sections by who said yes, without what was removed', async () => {
  await open();
  expect(screen.getAllByRole('header').map((h) => h.props.children)).toEqual([t.title, 'Sam said yes', 'Both said yes', 'Waiting for Sam', 'Ideas']);
  expect(screen.queryByText('Gone')).toBeNull();
  expect(screen.getAllByRole('button', { name: /^Say yes to/ })).toHaveLength(2);
});

test('your own favour comes before the long list of ideas', async () => {
  const view = await open();
  const text = JSON.stringify(view.toJSON());
  expect(text.indexOf(t.ownLabel)).toBeLessThan(text.indexOf('"Ideas"'));
});

test('saying yes', async () => {
  const view = await open();
  await press('Say yes to A long walk');
  expect(api).toHaveBeenCalledWith('approveFavour', { favourId: 'b' });
  world.favours = world.favours.map((f) => (f.id === 'b' ? favourRow({ id: 'b', title: 'A long walk' }) : f));
  await view.rerender(<Providers><Favours /></Providers>);
  expect(screen.queryByText('Sam said yes')).toBeNull();
});

test('your own: money, a repeat, 40 letters, and a failure keep what you typed', async () => {
  await open();
  expect(screen.getByLabelText(t.ownLabel).props.maxLength).toBe(40);
  await type('Give me cash');
  expect(screen.getByText('Favours are never about money.')).toBeTruthy();
  expect(button(t.add)).toBeDisabled();
  await type('breakfast in BED ');
  expect(screen.getByText(t.already)).toBeTruthy();
  api.mockRejectedValueOnce(new ApiFailure('network', 'x'));
  await type(' Bake a cake ');
  await press(t.add);
  expect(await screen.findByText(copy.errors.network)).toBeTruthy();
  expect(screen.getByLabelText(t.ownLabel).props.value).toBe(' Bake a cake ');
  await press(t.add);
  await waitFor(() => expect(screen.getByLabelText(t.ownLabel).props.value).toBe(''));
  expect(api).toHaveBeenLastCalledWith('proposeFavour', { title: 'Bake a cake' });
});

test('taking one off asks first', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await open();
  await press('Remove Do the dishes');
  expect(api).not.toHaveBeenCalled();
  await act(async () => alert.mock.calls[0]![2]!.find((b) => b.style === 'destructive')!.onPress!());
  expect(api).toHaveBeenCalledWith('removeFavour', { favourId: 'c' });
});

test('if your partner leaves meanwhile, the menu is still yours', async () => {
  world.partner = null;
  await open();
  expect(screen.getByText(t.youSaidYes)).toBeTruthy();
});
