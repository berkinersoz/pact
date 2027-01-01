import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { State } from 'react-native-gesture-handler';
import { readDraft, writeDraft, type Draft } from '../../src/habitDraft';
import { HabitNew } from '../../src/screens/habitNew';
import { dreamRow, favourRow, habitOfferRow, habitRow, habitWeekRow, ME, memberRow, SAM } from '../../test-rows';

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

let mockCovered: (() => void) | null;
jest.mock('../../src/ui/Wipe', () => ({ Wipe: ({ onCovered }: { onCovered: () => void }) => { mockCovered = onCovered; return null; } }));
const t = copy.habitNew;
const full: Draft = { what: 'read 10 pages', cue: 'after dinner', identity: 'a reader', favour: 'Breakfast in bed', target: 4, reminder: '20:30', counts: true };
const words = { what: 'read 10 pages', cue: 'after dinner', identity: 'a reader' };
beforeEach(async () => { mockCovered = null; await AsyncStorage.clear(); world.favours = [favourRow()]; api.mockResolvedValue({ habitId: 'new' }); });

const open = async (draft?: Partial<Draft>) => {
  if (draft) await writeDraft('u1', { ...full, ...draft });
  const r = await render(<Providers><HabitNew /></Providers>);
  await flushQueryUpdates();
  return r;
};
const input = () => screen.getByTestId('blank');
const type = (text: string) => fireEvent.changeText(input(), text);
const toSeal = async () => { await press(t.goOn); await press(t.create); };
const sealed = async () => { expect(mockCovered).not.toBeNull(); await act(async () => mockCovered!()); };

test('four blanks, one after the other, then the whole promise', async () => {
  await open();
  expect(screen.getByText(t.four('Sam'))).toBeTruthy();
  await press(t.define);
  expect(button(t.previous)).toBeDisabled();
  expect(button(t.next)).toBeDisabled();
  expect(input().props.maxLength).toBe(40);
  await type('   ');
  expect(button(t.next)).toBeDisabled();
  await press('read 10 pages');
  await press(t.next);
  expect(screen.getByRole('header', { name: t.cue.title })).toBeTruthy();
  await press('after dinner');
  await press(t.next);
  expect(screen.getByText(t.identity.reader)).toBeTruthy();
  await press('a reader');
  await press(t.next);
  expect(screen.getByRole('header', { name: 'A favour for Sam' })).toBeTruthy();
  await type('a song');
  expect(screen.getByText(copy.habit.waitingYes('Sam'))).toBeTruthy();
  await type('pay you 5');
  expect(screen.getByText(copy.favours.noMoney)).toBeTruthy();
  expect(button(t.next)).toBeDisabled();
  await press('Breakfast in bed');
  await press(t.next);
  expect(screen.getByText(t.there, { exact: false })).toBeTruthy();
  for (const b of ['read 10 pages', 'after dinner', 'a reader', 'breakfast in bed']) expect(button(b)).toBeTruthy();
});
test('another habit gets the other line', async () => {
  await open({ what: 'water the plants', identity: '' });
  expect(screen.getByText(t.identity.question)).toBeTruthy();
});
test('a part of the sentence opens its blank; putting the keyboard away keeps it', async () => {
  await open({ favour: '' });
  await press(t.fold);
  await press('after dinner');
  expect(input().props.value).toBe('after dinner');
  await press(t.previous);
  expect(input().props.value).toBe('read 10 pages');
});
test('settings, and what is sent', async () => {
  world.dreams.dreams = [dreamRow({ status: 'active', name: 'Lisbon' })];
  await open({});
  await press(t.goOn);
  expect(screen.getByRole('button', { name: '4 a week', selected: true })).toBeTruthy();
  expect(screen.getByRole('switch', { name: copy.habit.reminder }).props.value).toBe(true);
  await press('5 a week');
  await fireEvent(screen.getByRole('switch', { name: 'Counts toward Lisbon' }), 'valueChange', false);
  expect(screen.getByText('Sam gets breakfast in bed')).toBeTruthy();
  await press(copy.habit.changeFavour);
  await press(t.next);
  await toSeal();
  await press(copy.seal.tap);
  expect(api.mock.calls).toEqual([['createHabit', { ...words, target: 5, countsTowardDream: false, favour: { id: 'f1' }, reminderTime: '20:30' }]]);
  await sealed();
  expect(screen.getByText(t.other('Sam'))).toBeTruthy();
  expect(await readDraft('u1')).toBeNull();
  await press(copy.habitDone.details);
  expect(mockRouter.replace).toHaveBeenCalledWith('/habit/new');
});
test('without a Dream there is no switch for it', async () => {
  await open({ reminder: null });
  await press(t.goOn);
  expect(screen.getAllByRole('switch')).toHaveLength(1);
  await press(t.create);
  await press(copy.seal.tap);
  expect(api.mock.calls[0]![1]).toEqual({ ...words, target: 4, countsTowardDream: false, favour: { id: 'f1' } });
});
test('a hold seals once, and the seal stays busy until it is saved', async () => {
  let answer!: (v: unknown) => void;
  api.mockReturnValue(new Promise((r) => { answer = r; }));
  await open({});
  await toSeal();
  const hold = async () => { await act(async () => { fireGestureHandler(getByGestureTestId('hold') as never, [{ state: State.BEGAN }, { state: State.ACTIVE }, { state: State.END }]); await new Promise((r) => setTimeout(r)); }); };
  await hold();
  expect(api).toHaveBeenCalledTimes(1);
  expect(button(copy.seal.tap)).toBeDisabled();
  expect(mockCovered).toBeNull();
  await hold();
  expect(api).toHaveBeenCalledTimes(1);
  await act(async () => answer({ habitId: 'new' }));
  await flushQueryUpdates();
  await sealed();
  expect(screen.getByText(t.half)).toBeTruthy();
});
test('alone: three blanks, no favour, and your partner is invited', async () => {
  world.partner = null;
  const r = await open();
  expect(screen.getByText(t.three)).toBeTruthy();
  for (const [step, idea] of [[t.define, 'cook at home'], [t.next, 'after dinner'], [t.next, 'a good cook']] as const) { await press(step); await press(idea); }
  await press(t.next);
  expect(screen.queryByText(/slips/)).toBeNull();
  await press(t.goOn);
  expect(screen.queryByText(copy.habit.ifSlips)).toBeNull();
  await press(t.create);
  api.mockImplementation(async () => { world.habits = [habitRow({ id: 'new', active_from: '2027-01-01' })]; return { habitId: 'new' }; });
  await press(copy.seal.tap);
  expect(api.mock.calls[0]![1]).not.toHaveProperty('favour');
  await r.rerender(<Providers><HabitNew /></Providers>);
  await sealed();
  expect(screen.getByText(t.alone(true))).toBeTruthy();
  await press(copy.inviteAction);
  expect(mockRouter.replace).toHaveBeenCalledWith('/onboarding/invite');
});
test('closing keeps the sentence; it opens where it stopped', async () => {
  const r = await open();
  await press(t.define);
  await type('water the plants');
  await press(t.fold);
  await press(copy.nav.close);
  expect(mockRouter.back).toHaveBeenCalled();
  await r.unmount();
  await open();
  expect(screen.getByRole('header', { name: t.cue.title })).toBeTruthy();
  expect(button('water the plants')).toBeTruthy();
});
test('no place left says so and keeps everything', async () => {
  api.mockRejectedValue(new ApiFailure('limit_exceeded', ''));
  await open({});
  await toSeal();
  await press(copy.seal.tap);
  expect(screen.getByText(copy.errors.limit_exceeded)).toBeTruthy();
  expect(mockCovered).toBeNull();
  expect(await readDraft('u1')).toEqual(full);
  expect(button(copy.seal.tap)).toBeEnabled();
});
test('when the answer got lost the habit is looked for before another try', async () => {
  api.mockRejectedValueOnce(new ApiFailure('network', ''));
  world.habits = [habitRow({ id: 'old', ...words })];
  await open({});
  await toSeal();
  await press(copy.seal.tap);
  expect(screen.getByText(copy.errors.network)).toBeTruthy();
  world.habits = [habitRow({ id: 'old', ...words }), habitRow({ id: 'made', ...words })];
  await press(copy.seal.tap);
  expect(api).toHaveBeenCalledTimes(1);
  await sealed();
  await press(copy.habitDone.details);
  expect(mockRouter.replace).toHaveBeenCalledWith('/habit/made');
});
test('when it never arrived the second try sends it', async () => {
  api.mockRejectedValueOnce(new ApiFailure('network', ''));
  world.habits = [habitRow({ id: 'old', ...words })];
  await open({});
  await toSeal();
  await press(copy.seal.tap);
  await press(copy.seal.tap);
  expect(api).toHaveBeenCalledTimes(2);
});
test('your partner joins meanwhile: the favour is asked for, nothing is lost', async () => {
  world.partner = null;
  const r = await open({ favour: '' });
  await toSeal();
  api.mockImplementationOnce(async () => { world.partner = memberRow({ user_id: SAM, display_name: 'Sam' }); throw new ApiFailure('changed', ''); });
  await press(copy.seal.tap);
  await r.rerender(<Providers><HabitNew /></Providers>);
  await flushQueryUpdates();
  expect(screen.getByText(t.joined('Sam'))).toBeTruthy();
  await press('Breakfast in bed');
  await press(t.next);
  expect(button('read 10 pages')).toBeTruthy();
});
test('your partner leaves meanwhile: the favour goes', async () => {
  const r = await open({});
  await toSeal();
  api.mockImplementationOnce(async () => { world.partner = null; throw new ApiFailure('changed', ''); });
  await press(copy.seal.tap);
  await r.rerender(<Providers><HabitNew /></Providers>);
  await press(copy.seal.tap);
  expect(api.mock.calls[1]![1]).not.toHaveProperty('favour');
});

test('for a Dream that is still being made: it counts toward it, and the way back leads there', async () => {
  await writeDraft(ME, full);
  await render(<Providers><HabitNew dream="Japan" /></Providers>);
  await flushQueryUpdates();
  await press(t.goOn);
  expect(screen.getByRole('switch', { name: 'Counts toward Japan' })).toBeTruthy();
  await press(t.create);
  await press(copy.seal.tap);
  expect(api.mock.calls[0]![1]).toMatchObject({ countsTowardDream: true });
  await sealed();
  await press(t.toDream);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});

describe('an answer that got lost', () => {
  const made = habitRow({ id: 'made', ...words, status: 'waiting', sealed: false, target: 4 });
  const lose = async () => {
    api.mockRejectedValueOnce(new ApiFailure('network', ''));
    world.habits = [];
    const r = await open({});
    await toSeal();
    await press(copy.seal.tap);
    world.habits = [made];
    world.habitOffers = [habitOfferRow({ id: 'o1', habit_id: 'made', from_user: ME, target: 4, cue: words.cue })];
    api.mockClear();
    return r;
  };
  test('closed and opened again: the habit is there, so its sentence is done', async () => {
    const r = await lose();
    await r.unmount();
    await open();
    expect(button(t.define)).toBeTruthy();
    expect(await readDraft(ME)).toBeNull();
    expect(api).not.toHaveBeenCalled();
  });
  test('closed and opened again, and it never arrived: the sentence is still there', async () => {
    const r = await lose();
    await r.unmount();
    world.habits = [];
    await open();
    expect(button('read 10 pages')).toBeTruthy();
    await toSeal();
    await press(copy.seal.tap);
    expect(api.mock.calls.map(([action]) => action)).toEqual(['createHabit']);
  });
  test('what was changed before the next try is sent for the same habit', async () => {
    await lose();
    await press(copy.nav.back);
    await press('6 a week');
    await fireEvent(screen.getByRole('switch', { name: copy.habit.reminder }), 'valueChange', false);
    await press(t.create);
    await press(copy.seal.tap);
    expect(api.mock.calls).toEqual([
      ['sendHabitOffer', { habitId: 'made', seenOfferId: 'o1', target: 6, cue: words.cue, favour: { id: 'f1' } }],
      ['updateHabit', { habitId: 'made', reminderTime: null }],
    ]);
    await sealed();
  });
  test('new words go to the same habit, also when their answer gets lost too', async () => {
    await lose();
    await press(copy.nav.back); await press(copy.nav.back);
    await press('read 10 pages');
    await type('read 5 pages');
    await press(t.fold);
    await toSeal();
    api.mockImplementationOnce(async () => { world.habits = [{ ...made, what: 'read 5 pages' }]; throw new ApiFailure('network', ''); });
    await press(copy.seal.tap);
    await press(copy.seal.tap);
    expect(api.mock.calls.map(([action, p]) => [action, p.habitId, p.what])).toEqual([['updateHabit', 'made', 'read 5 pages'], ['updateHabit', 'made', 'read 5 pages']]);
    await sealed();
  });
  test('your partner answered it meanwhile: nothing of theirs is replaced unseen', async () => {
    await lose();
    world.habitOffers = [habitOfferRow({ id: 'o2', habit_id: 'made', from_user: SAM, target: 3 })];
    await press(copy.nav.back);
    await press('6 a week');
    await press(t.create);
    await press(copy.seal.tap);
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByText(copy.errors.changed)).toBeTruthy();
  });
});
test('while your new couple loads, what was typed and where you are stay', async () => {
  const r = await open();
  await press(t.define);
  await type('water the plants');
  world.loading = ['habits', 'weeks', 'dreams', 'habitOffers', 'favours'];
  await r.rerender(<Providers><HabitNew /></Providers>);
  world.loading = [];
  world.partner = null;
  await r.rerender(<Providers><HabitNew /></Providers>);
  expect(input().props.value).toBe('water the plants');
});
