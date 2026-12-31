import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { HabitDetail } from '../../src/screens/habitDetail';
import { checkinRow, favourRow, habitOfferRow, habitRow, habitWeekRow, ME, SAM } from '../../test-rows';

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

const t = copy.habitDetail;
const open = () => render(<Providers><HabitDetail id="h1" /></Providers>);
beforeEach(() => {
  world.habits = [habitRow({ active_from: '2026-10-19' })];
  world.favours = [favourRow(), favourRow({ id: 'f2', title: 'Foot rub' })];
  world.weeks.checkins = [checkinRow('2026-12-28')];
  world.history = { total: 28, days: ['2026-10-20', '2026-12-28'], kept: 8, weeks: 10 };
});

test('the promise, the numbers and the favour', async () => {
  await open();
  for (const words of ['3x a week, any days', 'Since October 19', '28']) expect(screen.getByText(words)).toBeTruthy();
  expect(screen.getByLabelText('This week: 1 of 3')).toBeTruthy();
  expect(screen.getByLabelText('Weeks kept: 8 of 10')).toBeTruthy();
  expect(screen.getByLabelText('2 check-ins over 11 weeks')).toBeTruthy();
  expect(screen.getAllByTestId('day-done', { includeHiddenElements: true })).toHaveLength(2);
  expect(screen.getAllByTestId('day', { includeHiddenElements: true })).toHaveLength(10 * 7 + 4 - 2);
  expect(screen.getByText('Sam gets breakfast in bed')).toBeTruthy();
  await press(t.openJar);
  expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(tabs)/jar');
  await press(t.edit);
  expect(mockRouter.push).toHaveBeenCalledWith('/habit/edit?id=h1');
});
test('alone: no favour and no Jar; a first week has no numbers', async () => {
  world.partner = null;
  world.habits = [habitRow({ sealed: false, favour_id: null, active_from: '2026-12-31' })];
  world.history = { total: 0, days: [], kept: 0, weeks: 0 };
  await open();
  expect(screen.getByLabelText(`Weeks kept: ${t.firstWeek}`)).toBeTruthy();
  // Monday to Wednesday were before it began.
  expect(screen.getAllByTestId('day', { includeHiddenElements: true })).toHaveLength(1);
  nothing(t.openJar);
});
test('a change on its way can be taken back', async () => {
  world.habitOffers = [habitOfferRow({ id: 'o5', target: 4, favour_id: 'f2' })];
  api.mockResolvedValue({ status: 'sealed' });
  await open();
  expect(screen.getByText('Your change is with Sam')).toBeTruthy();
  expect(screen.getByText('4x a week')).toBeTruthy();
  expect(screen.getByText('Sam gets foot rub')).toBeTruthy();
  await press(t.keep);
  expect(api.mock.calls).toEqual([['sendHabitOffer', { habitId: 'h1', seenOfferId: 'o5', target: 3, cue: 'after work', favour: { id: 'f1' } }]]);
});
test('with an idea from your partner, Edit is the answer', async () => {
  world.habitOffers = [habitOfferRow({ from_user: SAM, target: 4 })];
  await open();
  await press(t.edit);
  expect(mockRouter.push).toHaveBeenCalledWith('/habit/answer?id=h1');
});
test.each([['ended', t.ended], ['unknown', t.gone], ['your partner’s', t.gone]])('%s', async (kind, words) => {
  world.habits = kind === 'unknown' ? [] : [habitRow(kind === 'ended' ? { status: 'ended', user_id: ME } : { user_id: SAM })];
  await open();
  expect(screen.getByText(words)).toBeTruthy();
});
test('a favour that left the menu is not promised any more', async () => {
  world.favours = [favourRow({ removed_by: SAM })];
  await open();
  expect(screen.queryByText('Sam gets breakfast in bed')).toBeNull();
  expect(screen.getByText(copy.errors.favour_not_active)).toBeTruthy();
  await press(copy.habit.changeFavour);
  expect(mockRouter.push).toHaveBeenCalledWith('/habit/edit?id=h1');
});
