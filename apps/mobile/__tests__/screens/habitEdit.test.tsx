import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { HabitEdit } from '../../src/screens/habitEdit';
import { HabitEnd } from '../../src/screens/habitEdit/End';
import { dreamRow, favourRow, habitOfferRow, habitRow, habitWeekRow, ME, SAM } from '../../test-rows';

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

const t = copy.habitEdit;
const send = copy.habitAnswer.send('Sam');
const open = () => render(<Providers><HabitEdit id="h1" /></Providers>);
const blank = async (value: string, words: string) => {
  await fireEvent.press(screen.getAllByRole('button', { name: value })[0]!);
  await fireEvent.changeText(screen.getByLabelText(copy.habitNew.what.title), words);
};
beforeEach(() => {
  world.favours = [favourRow(), favourRow({ id: 'f2', title: 'Foot rub' })];
  world.dreams = { dreams: [dreamRow()], offers: [] };
});

test('words, reminder and Dream switch save at once', async () => {
  await open();
  await blank('go for a run', 'run 5 km ');
  await fireEvent(screen.getByRole('switch', { name: copy.habit.reminder }), 'valueChange', true);
  await fireEvent(screen.getByRole('switch', { name: 'Counts toward A weekend in Lisbon' }), 'valueChange', false);
  await press(t.save);
  expect(api.mock.calls).toEqual([['updateHabit', { habitId: 'h1', what: 'run 5 km', reminderTime: '19:00', countsTowardDream: false }]]);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('nothing changed closes without a call; an empty blank waits', async () => {
  await open();
  await press(t.save);
  expect(api).not.toHaveBeenCalled();
  expect(mockRouter.back).toHaveBeenCalled();
  await blank('go for a run', ' ');
  expect(button(t.save)).toBeDisabled();
});
test('the number and the favour go to the partner', async () => {
  await open();
  await press('4 a week');
  expect(screen.getByText(t.seals('Sam', 'Monday'))).toBeTruthy();
  await press(copy.habit.changeFavour);
  await press('Foot rub');
  await press(send);
  expect(api.mock.calls).toEqual([['sendHabitOffer', { habitId: 'h1', seenOfferId: null, target: 4, cue: 'after work', favour: { id: 'f2' } }]]);
});
test('both together: the number first, then the words; it says what is missing and sends only that again', async () => {
  world.habitOffers = [habitOfferRow({ id: 'o5', target: 5 })];
  api.mockResolvedValueOnce({}).mockRejectedValueOnce(new ApiFailure('network', ''));
  await open();
  expect(button('5 a week')).toBeSelected();
  await press('4 a week');
  await blank('go for a run', 'jog');
  await press(send);
  expect(api.mock.calls[0]).toEqual(['sendHabitOffer', { habitId: 'h1', seenOfferId: 'o5', target: 4, cue: 'after work', favour: { id: 'f1' } }]);
  expect(screen.getByText(t.onlySent('Sam', copy.errors.network))).toBeTruthy();
  await press(t.save);
  expect(api.mock.calls.slice(1)).toEqual([['updateHabit', { habitId: 'h1', what: 'jog' }], ['updateHabit', { habitId: 'h1', what: 'jog' }]]);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('alone the number is saved directly', async () => {
  world.partner = null;
  world.habits = [habitRow({ sealed: false, favour_id: null })];
  await open();
  nothing(copy.habit.changeFavour);
  await press('2 a week');
  await press(t.save);
  expect(api.mock.calls).toEqual([['sendHabitOffer', { habitId: 'h1', seenOfferId: null, target: 2, cue: 'after work' }]]);
});
test('a resting one starts from the version you sent, and is sent again', async () => {
  world.habits = [habitRow({ status: 'resting', sealed: false, favour_id: null })];
  world.habitOffers = [habitOfferRow({ target: 6, status: 'expired' })];
  await open();
  expect(screen.getByText(t.starts('Sam'))).toBeTruthy();
  await press(send);
  expect(api.mock.calls).toEqual([['sendHabitOffer', { habitId: 'h1', seenOfferId: null, target: 6, cue: 'after work', favour: { id: 'f1' } }]]);
});
test('an idea from your partner is answered first', async () => {
  world.habitOffers = [habitOfferRow({ from_user: SAM, target: 4 })];
  await open();
  expect(screen.getByText(copy.today.idea('Sam'))).toBeTruthy();
});

describe('ending it', () => {
  const end = () => render(<Providers><HabitEnd id="h1" /></Providers>);
  test('asks in a sheet, with what stays', async () => {
    await open();
    await press(t.end);
    expect(mockRouter.push).toHaveBeenCalledWith('/habit/end?id=h1');
    await screen.unmount();
    world.history.total = 28;
    await end();
    expect(screen.getByRole('header', { name: 'End Go for a run?' })).toBeTruthy();
    expect(screen.getByText('This week still settles as it is. Your 28 check-ins stay in your history.')).toBeTruthy();
    await press(copy.keep);
    expect(api).not.toHaveBeenCalled();
    await press(t.end);
    expect(api.mock.calls).toEqual([['endHabit', { habitId: 'h1' }]]);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(tabs)/today');
  });
  test('one that never started just goes', async () => {
    world.habits = [habitRow({ status: 'waiting', sealed: false, user_id: ME })];
    await end();
    expect(screen.getByText(copy.habitRest.letGoLine)).toBeTruthy();
  });
  test('a failure says so', async () => {
    api.mockRejectedValue(new ApiFailure('network', ''));
    await end();
    await press(t.end);
    expect(screen.getByText(copy.errors.network)).toBeTruthy();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
  });
});
