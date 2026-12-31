import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { copy } from '../../src/copy';
import { DreamTab } from '../../src/screens/dream';
import { DreamCounting } from '../../src/screens/dreamCounting';
import { DreamList } from '../../src/screens/dreamList';
import { checkinRow, dreamRow, feelingRow, habitRow, habitWeekRow, offerRow, SAM, weekRow } from '../../test-rows';
import { flat } from '../../test-tree';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: {} }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn(async () => ({})) }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
let mockScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ default: () => ({ width: 390, height: 844, scale: 2, fontScale: mockScale }) }));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };

const t = copy.dream;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const open = (el = <DreamTab />) => render(<Providers>{el}</Providers>);
const goes = async (name: string | RegExp, to: string) => { await press(name); expect(mockRouter.push).toHaveBeenLastCalledWith(to); };

const step = (n: number, start: string) => weekRow({ id: `s${n}`, week_start: start, status: 'final', good: true, dream_id: 'd1', step_number: n });
function onTheWay() {
  world.dreams = { dreams: [dreamRow(), dreamRow({ id: 'd0', name: 'Concert night', status: 'arrived', steps: 6, arrived_on: '2026-12-13' })], offers: [] };
  world.habits = [habitRow(), habitRow({ id: 'h2', user_id: SAM, what: 'read 20 pages' })];
  world.weeks = {
    weeks: [weekRow(), step(2, '2026-12-21'), step(1, '2026-12-14')],
    habitWeeks: [habitWeekRow(), habitWeekRow({ habit_id: 'h2', user_id: SAM, target: 5 }),
      habitWeekRow({ week_id: 's2', count: 3 }), habitWeekRow({ week_id: 's2', habit_id: 'h2', user_id: SAM, target: 5, count: 5 })],
    checkins: [checkinRow('2026-12-29')], feelings: [feelingRow({ week_id: 's2', best_moment: 'the long Sunday walk' })],
  };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  jest.clearAllMocks();
  mockScale = 1;
  resetWorld();
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

describe('loading', () => {
  test('first load, a failed one, and a failed refresh over what is there', async () => {
    world.loading = ['weeks'];
    const first = await open();
    expect(screen.getByLabelText(copy.loading)).toBeTruthy();
    await first.unmount();
    world.failing = ['weeks'];
    const failed = await open();
    await press(copy.errors.retry);
    expect(world.refetch).toHaveBeenCalledTimes(1);
    await failed.unmount();
    onTheWay();
    world.loading = [];
    await open();
    expect(screen.getByText(copy.offline)).toBeTruthy();
    expect(screen.getByText(t.progressShort(2, 8))).toBeTruthy();
  });
});

describe('before a Dream', () => {
  test('with a partner', async () => {
    await open();
    expect(screen.getByRole('header', { name: 'Where are you two going?' })).toBeTruthy();
    await goes(t.choose, '/dream/new');
  });
  test('alone', async () => {
    world.partner = null;
    await open();
    expect(screen.getByText('Where will you two go?')).toBeTruthy();
    await goes(t.getReady, '/dream/new');
    await goes(copy.inviteAction, '/onboarding/invite');
  });
  test('saved: send it, or edit it first', async () => {
    world.dreams = { dreams: [dreamRow({ status: 'saved', started_on: null })], offers: [] };
    await open();
    await press(t.sendTo('Sam'));
    await waitFor(() => expect(api).toHaveBeenCalledWith('sendDreamOffer', {
      dreamId: 'd1', seenOfferId: null, name: 'A weekend in Lisbon', steps: 8, picture: { kind: 'postcard', postcard: 'lisbon' },
    }));
    await goes(t.edit, '/dream/edit?id=d1');
  });
  test('saved, and changed by your partner since: it is shown first, not sent', async () => {
    world.dreams = { dreams: [dreamRow({ status: 'saved', started_on: null })], offers: [] };
    const view = await open();
    world.dreams = { dreams: [dreamRow({ status: 'saved', started_on: null, name: 'Porto' })], offers: [] };
    await press(t.sendTo('Sam'));
    expect(await screen.findByText(copy.errors.changed)).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
    await view.rerender(<Providers><DreamTab /></Providers>); // reading the Dreams draws them again
    expect(screen.getByText('Porto')).toBeTruthy();
    await press(t.sendTo('Sam'));
    await waitFor(() => expect(api).toHaveBeenCalledWith('sendDreamOffer', expect.objectContaining({ name: 'Porto' })));
  });
  test('saved and alone: the partner comes first', async () => {
    world.partner = null;
    world.dreams = { dreams: [dreamRow({ status: 'saved' })], offers: [] };
    await open();
    expect(screen.queryByRole('button', { name: /^Send to/ })).toBeNull();
    await goes(copy.inviteAction, '/onboarding/invite');
  });
});

describe('waiting for a yes', () => {
  test('yours can be changed, and taken back after a question', async () => {
    world.dreams = { dreams: [dreamRow({ status: 'waiting' })], offers: [offerRow()] };
    await open();
    expect(screen.getByText("Waiting for Sam's yes")).toBeTruthy();
    await goes(t.changeIt, '/dream/edit?id=d1');
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await press(t.takeBack);
    expect(api).not.toHaveBeenCalled();
    await act(async () => alert.mock.calls[0]![2]!.find((b) => b.text === t.takeBack)!.onPress!());
    await waitFor(() => expect(api).toHaveBeenCalledWith('discardDream', { dreamId: 'd1' }));
  });
  test('only its maker can take it back', async () => {
    world.dreams = { dreams: [dreamRow({ status: 'waiting', created_by: SAM })], offers: [offerRow()] };
    await open();
    expect(screen.queryByRole('button', { name: t.takeBack })).toBeNull();
  });
  test.each([['asked', [], t.asks('Sam')], ['reply', [offerRow({ id: 'o0', status: 'answered' })], t.idea('Sam')]])(
    '%s opens the answer', async (_, before, words) => {
      world.dreams = { dreams: [dreamRow({ status: 'waiting', created_by: SAM })], offers: [offerRow({ from_user: SAM }), ...before] };
      await open();
      await goes(new RegExp(words), '/dream/answer');
    });
});

describe('on the way', () => {
  beforeEach(onTheWay);

  test('steps, arrival, both panels, the receipts and how it works', async () => {
    await open();
    expect(screen.getByLabelText('2 of 8 steps taken. Next, step 3.')).toBeTruthy();
    expect(screen.getByText('2 of 8 steps')).toBeTruthy();
    expect(screen.getByText('Earliest arrival Feb 7, 2027')).toBeTruthy();
    expect(screen.getByText('To take step 3')).toBeTruthy();
    expect(screen.getByLabelText('Go for a run, 1 of 3')).toBeTruthy();
    expect(screen.getByLabelText('Read 20 pages, 0 of 5')).toBeTruthy();
    expect(screen.getByText('Dec 21 to 27')).toBeTruthy();
    expect(screen.getByText('5 of 5')).toBeTruthy();
    expect(screen.getByText('Best moment: the long Sunday walk')).toBeTruthy();
    expect(screen.getByText('It lands at settle-up on Sunday.')).toBeTruthy();
    await goes(t.edit, '/dream/edit?id=d1');
    await goes(t.changeHabits, '/dream/counting');
    await goes('Dream 2, see all your dreams', '/dream/list');
  });

  test('a tapped step says its week, or when it can come', async () => {
    await open();
    await press('Step 2, taken');
    expect(screen.getByTestId('step-note')).toHaveTextContent('Step 2Dec 21 to 27');
    await press('Step 3, next');
    expect(screen.getByTestId('step-note')).toHaveTextContent(/This week, if you both keep your habits/);
    await press('Step 5');
    expect(screen.getByTestId('step-note')).toHaveTextContent(/Jan 17, 2027 at the earliest/);
    await press('Step 5');
    expect(screen.queryByTestId('step-note')).toBeNull();
  });

  test('nobody has picked habits yet', async () => {
    world.habits = [];
    world.weeks = { ...world.weeks, habitWeeks: [] };
    await open();
    expect(screen.getByText(t.pickOne)).toBeTruthy();
    expect(screen.getByText(t.picking)).toBeTruthy();
  });

  test('another number of steps, suggested by either', async () => {
    world.dreams.offers = [offerRow({ from_user: SAM, steps: 10 })];
    const first = await open();
    await goes(/Sam suggests 10 steps/, '/dream/answer');
    await first.unmount();
    world.dreams.offers = [offerRow({ steps: 10 })];
    await open();
    expect(screen.getByText("You suggested 10 steps. Waiting for Sam's yes.")).toBeTruthy();
  });

  test.each([[1, 'row'], [2, 'column']])('at text size %d the panels are in a %s', async (scale, direction) => {
    mockScale = scale;
    await open();
    expect(flat(screen.getByTestId('panels')).flexDirection).toBe(direction);
  });
});

describe('your dreams', () => {
  test('what is on the way, saved and reached', async () => {
    onTheWay();
    world.dreams.dreams.push(dreamRow({ id: 'd3', name: 'A cabin', status: 'saved' }), dreamRow({ id: 'd4', name: 'Old plan', status: 'stopped' }));
    await open(<DreamList />);
    expect(screen.getByText(t.onTheWay)).toBeTruthy();
    expect(screen.getByText('6 steps, December 13')).toBeTruthy();
    expect(screen.queryByText('Old plan')).toBeNull();
    await press(/A cabin/);
    expect(mockRouter.replace).toHaveBeenLastCalledWith('/dream/edit?id=d3');
    await press(t.saveNext);
    expect(mockRouter.replace).toHaveBeenLastCalledWith('/dream/new');
  });
});

describe('change habits', () => {
  test('only yours, and when a change begins', async () => {
    onTheWay();
    await open(<DreamCounting />);
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    expect(screen.getByText(t.countingWhen)).toBeTruthy();
    await fireEvent(screen.getByRole('switch'), 'valueChange', false);
    await waitFor(() => expect(api).toHaveBeenCalledWith('updateHabit', { habitId: 'h1', countsTowardDream: false }));
  });
  test('without habits', async () => {
    world.habits = [];
    await open(<DreamCounting />);
    expect(screen.getByText(copy.dreamNew.noHabits)).toBeTruthy();
  });
});
