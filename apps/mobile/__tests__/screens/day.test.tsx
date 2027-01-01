import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { Day } from '../../src/screens/day';
import { checkinRow, habitRow, habitWeekRow, weekRow } from '../../test-rows';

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

const open = (date = '2026-12-29') => render(<Providers><Day date={date} /></Providers>);
const t = copy.day;

test('one row for each habit that ran', async () => {
  world.habits = [habitRow(), habitRow({ id: 'b', what: 'stretch' }), habitRow({ id: 'w', what: 'wait', status: 'waiting' })];
  world.weeks.habitWeeks = [habitWeekRow(), habitWeekRow({ habit_id: 'b', first_day: '2026-12-30' })];
  world.weeks.checkins = [checkinRow('2026-12-29')];
  await open();
  expect(screen.getByRole('header', { name: 'Tuesday 29' })).toBeTruthy();
  expect(screen.getByText('Done on Tuesday')).toBeTruthy();
  expect(screen.getByText(t.later)).toBeTruthy();
  expect(screen.queryByText('Wait')).toBeNull();
  nothing('Mark done: Stretch');
  await press('Add a photo: Go for a run');
  expect(mockRouter.push).toHaveBeenCalledWith('/habit/photo?id=h1&date=2026-12-29');
});
test('plus fills in that day, and a failure says so here', async () => {
  await open();
  expect(screen.getByText(t.rest)).toBeTruthy();
  api.mockRejectedValueOnce(new ApiFailure('network', ''));
  await press('Mark done: Go for a run');
  expect(api.mock.calls).toEqual([['checkIn', { habitId: 'h1', localDate: '2026-12-29' }]]);
  expect(screen.getByText(copy.today.notSaved)).toBeTruthy();
  await press(copy.errors.retry);
  expect(api).toHaveBeenCalledTimes(2);
});
test('back and next stay in weeks that are open', async () => {
  await open('2026-12-28');
  expect(button(t.before)).toBeDisabled();
  for (let i = 0; i < 3; i++) await press(t.after);
  expect(screen.getByRole('header', { name: 'Thursday 31' })).toBeTruthy();
  expect(screen.getByText(t.notYet)).toBeTruthy();
  expect(button(t.after)).toBeDisabled();
});
test('last week’s days show last week’s habits', async () => {
  at('2027-01-04T10:00:00Z');
  world.weeks.weeks = [weekRow({ id: 'w2', week_start: '2027-01-04' }), weekRow()];
  world.weeks.habitWeeks = [habitWeekRow()];
  await open('2027-01-03');
  expect(button('Mark done: Go for a run')).toBeTruthy();
});
test('a week that has settled meanwhile', async () => {
  world.weeks.weeks = [weekRow({ status: 'final' })];
  await open();
  expect(screen.getByText(t.settled)).toBeTruthy();
  nothing(/Mark done/); nothing(t.before);
  await press(copy.nav.close);
  expect(mockRouter.back).toHaveBeenCalled();
});
