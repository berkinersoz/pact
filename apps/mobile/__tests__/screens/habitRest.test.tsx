import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { Alert } from 'react-native';
import { HabitRest } from '../../src/screens/habitRest';
import { favourRow, habitOfferRow, habitRow, habitWeekRow, ME } from '../../test-rows';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: {} }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };

const at = (now: string) => jest.useFakeTimers({ now: new Date(now), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => { await fireEvent.press(button(name)); await flushQueryUpdates(); };
const nothing = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).toBeNull();
beforeEach(() => {
  at('2026-12-31T12:00:00Z');
  jest.clearAllMocks();
  resetWorld();
  world.weeks.habitWeeks = [habitWeekRow()];
  api.mockReset().mockResolvedValue({});
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

const t = copy.habitRest;
const open = () => render(<Providers><HabitRest id="h1" /></Providers>);
beforeEach(() => {
  world.habits = [habitRow({ status: 'resting', sealed: false, favour_id: null, target: 4 })];
  world.habitOffers = [habitOfferRow({ from_user: ME, target: 4, status: 'expired' })];
  world.favours = [favourRow()];
});

test('ask again sends the same version', async () => {
  await open();
  expect(screen.getByRole('header', { name: 'Go for a run is resting' })).toBeTruthy();
  await press(t.again('Sam'));
  expect(api.mock.calls).toEqual([['sendHabitOffer', { habitId: 'h1', seenOfferId: null, target: 4, cue: 'after work', favour: { id: 'f1' } }]]);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('change it first opens edit', async () => {
  await open();
  await press(t.change);
  expect(mockRouter.replace).toHaveBeenCalledWith('/habit/edit?id=h1');
});
test('letting go asks first', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await open();
  await press(t.letGo);
  expect(api).not.toHaveBeenCalled();
  expect(alert.mock.calls[0]![0]).toBe('Let Go for a run go?');
  await act(async () => { alert.mock.calls[0]![2]![1]!.onPress!(); });
  await flushQueryUpdates();
  expect(api.mock.calls).toEqual([['endHabit', { habitId: 'h1' }]]);
  expect(mockRouter.back).toHaveBeenCalled();
});
test('with three habits it says to end one', async () => {
  world.habits.push(...['a', 'b', 'c'].map((id) => habitRow({ id })));
  await open();
  expect(screen.getByText(copy.today.full)).toBeTruthy();
  expect(button(t.again('Sam'))).toBeDisabled();
  expect(button(t.letGo)).toBeEnabled();
});
test('a favour that left the menu: change it first', async () => {
  world.favours[0]!.removed_by = ME;
  await open();
  expect(screen.getByText(copy.errors.favour_not_active)).toBeTruthy();
  expect(button(t.again('Sam'))).toBeDisabled();
  expect(button(t.change)).toBeEnabled();
});
test('a failure says so', async () => {
  api.mockRejectedValue(new ApiFailure('network', ''));
  await open();
  await press(t.again('Sam'));
  expect(screen.getByText(copy.errors.network)).toBeTruthy();
  expect(mockRouter.back).not.toHaveBeenCalled();
});
