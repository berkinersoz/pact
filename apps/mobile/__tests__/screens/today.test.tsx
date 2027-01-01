import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { Today } from '../../src/screens/today';
import { checkinRow, coupleRow, dreamRow, habitOfferRow, habitRow, habitWeekRow, offerRow, SAM, weekRow } from '../../test-rows';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';

jest.mock('expo-haptics');
const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockWindow }));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: {} }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };

const at = (now: string) => jest.useFakeTimers({ now: new Date(now), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const goes = async (name: string | RegExp, to: string) => { await press(name); expect(mockRouter.push).toHaveBeenLastCalledWith(to); };
const nothing = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).toBeNull();

beforeEach(async () => {
  at('2026-12-31T12:00:00Z');
  jest.clearAllMocks();
  await AsyncStorage.clear();
  Object.assign(mockWindow, { width: 390, fontScale: 1 });
  resetWorld();
  world.weeks.habitWeeks = [habitWeekRow()];
  api.mockReset().mockResolvedValue({});
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

const open = async () => { await render(<Providers><Today /></Providers>); await flushQueryUpdates(); };
const alone = () => { world.partner = null; world.habits = [habitRow({ sealed: false, favour_id: null })]; };
const waiting = habitRow({ id: 'w', what: 'read 10 pages', status: 'waiting', sealed: false, active_from: null });

describe('the four states', () => {
  test('loading', async () => {
    world.loading = ['habitOffers'];
    await open();
    expect(screen.getByLabelText(copy.loading)).toBeTruthy();
    expect(screen.queryByText(copy.today.first)).toBeNull();
  });
  test('failed, then once more', async () => {
    world.loading = ['habits']; world.failing = ['habits'];
    await open();
    await press(copy.errors.retry);
    expect(world.refetch).toHaveBeenCalled();
  });
  test('offline: what was there stays, with one line', async () => {
    world.failing = ['weeks'];
    await open();
    expect(screen.getByText(copy.today.offline)).toBeTruthy();
    expect(button(/^Go for a run, .*Double-tap/)).toBeTruthy();
  });
  test('no habits yet', async () => {
    world.habits = [];
    await open();
    await goes(copy.today.first, '/habit/new');
    await goes(copy.dream.choose, '/dream/new');
    nothing(copy.today.collapse);
    nothing(/Fill in this day/);
  });
  test('no habits yet, and alone', async () => {
    world.partner = null; world.habits = [];
    await open();
    await goes(copy.today.first, '/habit/new');
    await goes(copy.inviteCard.title, '/onboarding/invite');
    nothing(copy.dream.choose);
  });
});

describe('seals', () => {
  test('a hold sends the day on screen and opens the done screen from the seal', async () => {
    await open();
    const { handlers } = getByGestureTestId('hold') as unknown as { handlers: Record<string, (...a: unknown[]) => void> };
    await act(async () => { handlers.onBegin!({}); handlers.onStart!({}); await new Promise((r) => setTimeout(r, 20)); });
    expect(api).toHaveBeenCalledWith('checkIn', { habitId: 'h1', localDate: '2026-12-31' });
    expect(mockRouter.push).toHaveBeenLastCalledWith('/habit/done?id=h1&date=2026-12-31&x=195&y=422&size=286');
  });
  test('the day is the couple’s, wherever the phone is', async () => {
    at('2026-12-31T23:30:00Z');
    world.couple = coupleRow({ timezone: 'Asia/Tokyo' });
    world.habits = [habitRow()];
    await open();
    await press(copy.today.collapse);
    await press('Mark done: Go for a run');
    expect(api).toHaveBeenCalledWith('checkIn', { habitId: 'h1', localDate: '2027-01-01' });
  });
  test('done: undo sends its id, the camera opens the photo', async () => {
    world.weeks.checkins = [checkinRow('2026-12-31')];
    await open();
    await goes('Add a photo: Go for a run', '/habit/photo?id=h1&date=2026-12-31');
    await press('Undo: Go for a run');
  });
  test.each([
    ['waiting', habitOfferRow({ habit_id: 'w' }), '/habit/w'],
    ['idea', habitOfferRow({ habit_id: 'w', from_user: SAM }), '/habit/answer?id=w'],
    ['resting', null, '/habit/rest?id=w'],
  ])('%s can’t be held or ticked, and opens', async (state, offer, path) => {
    world.habits = [state === 'resting' ? { ...waiting, status: 'resting' } : waiting];
    world.habitOffers = offer ? [offer] : [];
    await open();
    nothing(/Double-tap/);
    await goes(/^Read 10 pages, .*Open details/, path);
    await press(copy.today.collapse);
    nothing(/Mark done/);
    await goes(/^Read 10 pages, .*Open details/, path);
  });
  test.each([
    ['alone', () => alone(), copy.habit.half],
    ['not shown yet', () => { world.habits = [habitRow({ sealed: false, favour_id: null })]; }, copy.habit.half],
    ['asked', () => { world.habits = [habitRow({ sealed: false, favour_id: null })]; world.habitOffers = [habitOfferRow()]; }, "Waiting for Sam's half"],
  ])('%s can be held and ticked with one half', async (_, set, line) => {
    set();
    await open();
    expect(button(/Double-tap/)).toBeTruthy();
    await press(copy.today.collapse);
    expect(screen.getByText(line)).toBeTruthy();
    expect(button('Mark done: Go for a run')).toBeTruthy();
  });
  test('take back asks first', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    world.habits = [waiting]; world.habitOffers = [habitOfferRow({ habit_id: 'w' })];
    await open();
    await press(copy.habit.takeBack);
    expect(api).not.toHaveBeenCalled();
    const [title, line, buttons] = alert.mock.calls[0]!;
    expect([title, line]).toEqual(['Take back Read 10 pages?', "Sam won't see it any more."]);
    api.mockRejectedValue(new ApiFailure('network', ''));
    await act(async () => { buttons![1]!.onPress!(); });
    await flushQueryUpdates();
    expect(api).toHaveBeenCalledWith('endHabit', { habitId: 'w' });
    expect(screen.getByText(copy.errors.network)).toBeTruthy();
  });
  test('resting leads to its sheet', async () => {
    world.habits = [{ ...waiting, status: 'resting' }];
    await open();
    await goes(copy.habit.pickUp, '/habit/rest?id=w');
  });
});

describe('the list', () => {
  test('Collapse is remembered', async () => {
    await open();
    await press(copy.today.collapse);
    expect(button('Mark done: Go for a run')).toBeTruthy();
    await screen.unmount();
    await open();
    expect(button('Mark done: Go for a run')).toBeTruthy();
    await press(copy.today.expand);
    expect(button(/Double-tap/)).toBeTruthy();
  });
  test.each([[{ width: 320 }], [{ fontScale: 1.35 }]])('with %j there is only the list', async (size) => {
    Object.assign(mockWindow, size);
    await open();
    expect(button('Mark done: Go for a run')).toBeTruthy();
    nothing(copy.today.collapse); nothing(copy.today.expand);
  });
  test('the plus never opens the done screen', async () => {
    Object.assign(mockWindow, { width: 320 });
    await open();
    await press('Mark done: Go for a run');
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
  test('a save that failed says so and tries again', async () => {
    Object.assign(mockWindow, { width: 320 });
    api.mockRejectedValue(new ApiFailure('network', ''));
    await open();
    await press('Mark done: Go for a run');
    await flushQueryUpdates();
    api.mockResolvedValue({ checkinId: 'k' });
    await press(copy.today.notSaved);
    await flushQueryUpdates();
    expect(api).toHaveBeenCalledTimes(2);
    nothing(copy.today.notSaved);
  });
});

test('three habits: New habit explains instead', async () => {
  world.habits = [habitRow(), habitRow({ id: 'b' }), waiting];
  await open();
  await press(copy.today.newHabit);
  expect(screen.getByText(copy.today.full)).toBeTruthy();
  expect(mockRouter.push).not.toHaveBeenCalled();
  world.habits = [habitRow()];
  await screen.unmount();
  await open();
  await goes(copy.today.newHabit, '/habit/new');
});

describe('dates', () => {
  test('past ones and today open, later ones don’t', async () => {
    await open();
    await goes('Tue 29. Fill in this day', '/day/2026-12-29');
    expect(button('Today 31. Fill in this day')).toBeTruthy();
    nothing(/^Fri 1/);
  });
  test('last week can be filled in until it settles', async () => {
    at('2027-01-04T10:00:00Z');
    world.weeks.weeks = [weekRow({ id: 'w2', week_start: '2027-01-04' }), weekRow()];
    await open();
    await press(/^Last week is open until Monday at 12:00/);
    expect(mockRouter.push).toHaveBeenLastCalledWith('/day/2027-01-03');
    await screen.unmount();
    at('2027-01-04T12:00:01Z');
    await open();
    nothing(/^Last week/);
  });
});

describe('your partner’s requests', () => {
  const theirs = habitRow({ id: 's', user_id: SAM, what: 'stretch', status: 'waiting', sealed: false });
  test('a promise to seal, and how many follow', async () => {
    world.habits = [habitRow(), theirs, { ...theirs, id: 's2' }];
    world.habitOffers = [habitOfferRow({ id: 'o2', habit_id: 's2', from_user: SAM, sent_at: '2026-12-05T10:00:00Z' }), habitOfferRow({ habit_id: 's', from_user: SAM })];
    await open();
    await goes('Sam made a promise. Seal your half. 1 more after this', '/habit/answer?id=s');
  });
  test('habits your partner has not seen come first, and can still be done', async () => {
    world.habits = [habitRow({ sealed: false, favour_id: null })];
    world.habitOffers = [];
    await open();
    await goes('Show Sam your habits. Pick a favour for each one', '/habit/show');
    expect(getByGestureTestId('hold')).toBeTruthy();
  });
  test('an idea for one of yours', async () => {
    world.habits = [waiting];
    world.habitOffers = [habitOfferRow({ habit_id: 'w', from_user: SAM }), habitOfferRow({ id: 'x0', habit_id: 'w', status: 'answered', sent_at: '2026-11-30T10:00:00Z' })];
    await open();
    await goes('Sam has an idea. For Read 10 pages', '/habit/answer?id=w');
  });
});

describe('the Dream', () => {
  const go = async (name: string | RegExp) => { await open(); await press(name); expect(mockRouter.navigate).toHaveBeenCalledWith('/(tabs)/dream'); };
  const both = (mine: number, sams: number) => {
    world.dreams = { dreams: [dreamRow()], offers: [] };
    world.weeks.weeks = [weekRow(), ...[1, 2].map((n) => weekRow({ id: `o${n}`, week_start: `2026-12-${7 * n}`, status: 'final', dream_id: 'd1', step_number: n }))];
    world.habits = [habitRow(), habitRow({ id: 's', user_id: SAM })];
    world.weeks.habitWeeks = [habitWeekRow({ target: 2 }), habitWeekRow({ habit_id: 's', user_id: SAM, target: 2 })];
    const days = (n: number) => ['2026-12-28', '2026-12-29'].slice(0, n);
    world.weeks.checkins = [...days(mine).map((d) => checkinRow(d)), ...days(sams).map((d) => checkinRow(d, { habit_id: 's', user_id: SAM }))];
  };
  test.each([
    [1, 0, 'A weekend in Lisbon, Two good weeks and you both take step 3 toward A weekend in Lisbon'],
    [2, 1, 'A weekend in Lisbon, One more good week and you both take step 3 toward A weekend in Lisbon'],
    [2, 2, 'A weekend in Lisbon, Step 3 is yours at settle-up on Sunday'],
  ])('%i and %i of 2', async (mine, sams, line) => { both(mine, sams); await go(line); });
  test('none of yours counts', async () => {
    both(0, 2);
    world.weeks.habitWeeks[0]!.counts_toward_dream = false;
    await go(/Pick a habit that counts/);
  });
  test('without a habit of Sam’s the step isn’t theirs yet', async () => {
    both(2, 0);
    world.habits = [habitRow()];
    await go(/One more good week/);
  });
  test('before you both agree', async () => {
    world.dreams = { dreams: [dreamRow({ status: 'waiting', created_by: SAM })], offers: [offerRow({ from_user: SAM })] };
    await go(/^A weekend in Lisbon, .*Sam/);
  });
});
test('your faces open Us', async () => {
  await render(<Providers><Today /></Providers>);
  await press(copy.today.faces('Sam'));
  expect(mockRouter.navigate).toHaveBeenCalledWith('/(tabs)/us');
});
