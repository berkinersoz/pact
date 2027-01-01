import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { HabitShow } from '../../src/screens/habitShow';
import { favourRow, habitOfferRow, habitRow, habitWeekRow, SAM } from '../../test-rows';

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

const t = copy.habitShow;
const ui = () => <Providers><HabitShow /></Providers>;
const send = copy.habitAnswer.send('Sam');
const solo = { sealed: false, favour_id: null } as const;
beforeEach(() => {
  world.habits = [habitRow(solo), habitRow({ ...solo, id: 'h2', what: 'stretch', cue: 'at noon', target: 4 }), habitRow({ id: 'done' }), habitRow({ ...solo, id: 'asked' }), habitRow({ ...solo, id: 's', user_id: SAM })];
  world.habitOffers = [habitOfferRow({ habit_id: 'asked' })];
  world.favours = [favourRow(), favourRow({ id: 'f2', title: 'Foot rub' })];
  world.history = { total: 5, days: [], kept: 0, weeks: 0 };
});

test('a different favour for each habit your partner has not seen', async () => {
  await render(ui());
  expect(screen.getAllByText(/check-ins so far/).map((n) => n.props.children)).toEqual(['3x a week, 5 check-ins so far', '4x a week, 5 check-ins so far']);
  await press(send);
  expect(api.mock.calls).toEqual([
    ['sendHabitOffer', { habitId: 'h1', seenOfferId: null, target: 3, cue: 'after work', favour: { id: 'f1' } }],
    ['sendHabitOffer', { habitId: 'h2', seenOfferId: null, target: 4, cue: 'at noon', favour: { id: 'f2' } }],
  ]);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('another favour; without an agreed one it waits for a choice', async () => {
  world.favours = [favourRow()];
  await render(ui());
  expect(button(send)).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText(copy.favours.ownLabel), 'a song');
  await press(t.changeFor('Go for a run'));
  await press('Foot rub');
  await press(send);
  expect(api.mock.calls.map((c) => c[1].favour)).toEqual([{ title: 'Foot rub' }, { title: 'a song' }]);
});
test('when one fails, the ones before it are not sent again', async () => {
  api.mockResolvedValueOnce({}).mockRejectedValueOnce(new ApiFailure('network', ''));
  await render(ui());
  await press(send);
  expect(screen.getByText(`${t.left(1)} ${copy.errors.network}`)).toBeTruthy();
  expect(mockRouter.back).not.toHaveBeenCalled();
  await press(send);
  expect(api.mock.calls.map((c) => c[1].habitId)).toEqual(['h1', 'h2', 'h2']);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('with nothing left to show it says so', async () => {
  world.habits = [];
  await render(ui());
  expect(screen.getByText(t.none)).toBeTruthy();
});

test('a habit that has no check-ins yet does not count to zero', async () => {
  world.history = { total: 0, days: [], kept: 0, weeks: 0 };
  await render(ui());
  expect(screen.queryByText(/so far$/)).toBeNull();
  expect(screen.getByText('4x a week')).toBeTruthy();
});
