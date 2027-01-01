import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { HabitAnswer } from '../../src/screens/habitAnswer';
import { favourRow, habitOfferRow, habitRow, habitWeekRow, ME, SAM } from '../../test-rows';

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
const t = copy.habitAnswer;
const ui = () => <Providers><HabitAnswer id="h1" /></Providers>;
const theirs = { user_id: SAM, status: 'waiting', sealed: false, active_from: null, what: 'stretch', cue: 'before bed', identity: 'a calm person' } as const;
beforeEach(() => {
  mockCovered = null;
  world.habits = [habitRow(theirs)];
  world.habitOffers = [habitOfferRow({ id: 'o1', from_user: SAM, target: 4, cue: 'before bed' })];
  world.favours = [favourRow(), favourRow({ id: 'f2', title: 'Foot rub' })];
  world.weeks.habitWeeks = [];
});
const field = (label: string) => screen.getByLabelText(label);

test('seals exactly the version on screen', async () => {
  const r = await render(ui());
  expect(screen.getByText('A promise from Sam')).toBeTruthy();
  expect(screen.getByText('4x a week, any days')).toBeTruthy();
  expect(screen.getByText("If Sam's week slips, you get breakfast in bed")).toBeTruthy();
  api.mockImplementation(async () => {
    world.habits = [habitRow({ ...theirs, status: 'active', sealed: true, target: 4, active_from: '2026-12-31' })];
    world.habitOffers = [];
    world.weeks.habitWeeks = [habitWeekRow({ user_id: SAM, target: 2, first_day: '2026-12-31' })];
    return {};
  });
  await press(copy.seal.tap);
  expect(api.mock.calls).toEqual([['sealHabit', { habitId: 'h1', offerId: 'o1' }]]);
  await r.rerender(ui());
  await act(async () => mockCovered!());
  expect(screen.getByText(t.sealed)).toBeTruthy();
  expect(screen.getByText('Stretch, before bed. It starts today. The first week is short, so 2 times are enough.')).toBeTruthy();
});
test('a suggestion: what and who stay theirs; nothing changed is a seal', async () => {
  await render(ui());
  await press(t.suggest);
  expect(screen.getByText('Sam wrote 4x a week')).toBeTruthy();
  nothing('stretch'); nothing('a calm person');
  expect(screen.getByRole('button', { name: 'before bed', selected: true })).toBeTruthy();
  await press(t.asIs);
  expect(api).toHaveBeenCalledWith('sealHabit', { habitId: 'h1', offerId: 'o1' });
  expect(screen.getByText(t.sealed)).toBeTruthy();
});
test('a changed one is sent with a line', async () => {
  api.mockResolvedValue({ status: 'sent' });
  await render(ui());
  await press(t.suggest);
  await press('3 a week');
  await press('Foot rub');
  await fireEvent.changeText(field(t.ownCue), 'after lunch ');
  const line = field(copy.dreamAnswer.lineFor('Sam'));
  expect(line.props.maxLength).toBe(80);
  await fireEvent.changeText(line, ' Start with 3? ');
  await press(t.send('Sam'));
  expect(api.mock.calls).toEqual([['sendHabitOffer', { habitId: 'h1', seenOfferId: 'o1', target: 3, cue: 'after lunch', favour: { id: 'f2' }, note: 'Start with 3?' }]]);
  expect(screen.getByText('Your idea is with Sam')).toBeTruthy();
  expect(screen.getByText(t.sentLine('Sam'))).toBeTruthy();
});

describe('an answer to your version', () => {
  beforeEach(() => {
    world.habits = [habitRow({ status: 'waiting', sealed: false, target: 4 })];
    world.habitOffers = [
      habitOfferRow({ id: 'o2', from_user: SAM, target: 3, favour_id: 'f2', note: 'Start with 3?', sent_at: '2026-12-30T10:00:00Z' }),
      habitOfferRow({ id: 'o1', from_user: ME, target: 4, status: 'answered', sent_at: '2026-12-29T10:00:00Z' }),
    ];
  });
  test('only what differs, theirs first; all of it is a seal', async () => {
    await render(ui());
    expect(screen.getByText('Start with 3?')).toBeTruthy();
    expect(screen.getAllByRole('radio').map((r) => r.props.accessibilityLabel)).toEqual(['Yours: 4x a week', "Sam's: 3x a week", 'Yours: Breakfast in bed', "Sam's: Foot rub"]);
    expect(screen.getByRole('radio', { name: "Sam's: 3x a week", checked: true })).toBeTruthy();
    expect(screen.getByText(copy.habit.ifYours('Sam'))).toBeTruthy();
    await press(t.sealIdea('Sam'));
    expect(api.mock.calls).toEqual([['sealHabit', { habitId: 'h1', offerId: 'o2' }]]);
  });
  test('any of yours sends it back; your half stays sealed', async () => {
    api.mockResolvedValue({ status: 'sent' });
    await render(ui());
    await fireEvent.press(screen.getByRole('radio', { name: 'Yours: 4x a week' }));
    await press(copy.dreamAnswer.sendBack('Sam'));
    expect(api.mock.calls).toEqual([['sendHabitOffer', { habitId: 'h1', seenOfferId: 'o2', target: 4, cue: 'after work', favour: { id: 'f2' } }]]);
    expect(screen.getByText(`${t.sentLine('Sam')} ${t.halfThere}`)).toBeTruthy();
  });
  test('it works for their habit too', async () => {
    world.habits = [habitRow({ ...theirs, target: 4 })];
    await render(ui());
    expect(screen.getByText(copy.habit.ifTheirs('Sam'))).toBeTruthy();
    expect(screen.getByText(t.restTheirs('Sam'))).toBeTruthy();
  });
  test('a favour that left the menu asks for another', async () => {
    world.favours[1]!.removed_by = ME;
    api.mockResolvedValue({ status: 'sent' });
    await render(ui());
    expect(screen.getByText(copy.errors.favour_not_active)).toBeTruthy();
    expect(button(copy.dreamAnswer.sendBack('Sam'))).toBeDisabled();
    await press('Breakfast in bed');
    await press(copy.dreamAnswer.sendBack('Sam'));
    expect(api.mock.calls[0]![1]).toMatchObject({ target: 3, favour: { id: 'f1' } });
  });
});

describe('a change of what you both sealed', () => {
  beforeEach(() => { world.habits = [habitRow({ user_id: SAM })]; world.habitOffers = [habitOfferRow({ id: 'o3', from_user: SAM, target: 5 })]; });
  test('old beside new, from next week', async () => {
    await render(ui());
    expect(screen.getByRole('radio', { name: 'Now: 3x a week' })).toBeTruthy();
    expect(screen.getByText(t.fromNext('Monday'))).toBeTruthy();
    await press(t.sealIdea('Sam'));
    expect(screen.getByText(`Go for a run, after work. ${t.fromNext('Monday')}`)).toBeTruthy();
  });
  test('keeping the old one goes back to Today', async () => {
    api.mockResolvedValue({ status: 'sealed' });
    await render(ui());
    await fireEvent.press(screen.getByRole('radio', { name: 'Now: 3x a week' }));
    await press(t.keep);
    expect(api.mock.calls[0]![1]).toEqual({ habitId: 'h1', seenOfferId: 'o3', target: 3, cue: 'after work', favour: { id: 'f1' } });
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

test('a favour gone before the seal leads to a suggestion', async () => {
  world.favours[0]!.removed_by = SAM;
  await render(ui());
  expect(screen.getByText(copy.errors.favour_not_active)).toBeTruthy();
  expect(button(t.send('Sam'))).toBeDisabled();
});
test('a newer version is shown with a sentence, and only it is sealed', async () => {
  const r = await render(ui());
  api.mockImplementationOnce(async () => { world.habitOffers = [habitOfferRow({ id: 'o9', from_user: SAM, target: 2 })]; throw new ApiFailure('changed', ''); });
  await press(copy.seal.tap);
  await r.rerender(ui());
  expect(screen.getByText(copy.errors.changed)).toBeTruthy();
  expect(screen.getByText('2x a week, any days')).toBeTruthy();
  expect(mockCovered).toBeNull();
  await press(copy.seal.tap);
  expect(api.mock.calls[1]).toEqual(['sealHabit', { habitId: 'h1', offerId: 'o9' }]);
});
test('one that was taken back', async () => {
  const r = await render(ui());
  world.habits = []; world.habitOffers = [];
  await r.rerender(ui());
  expect(screen.getByText(t.gone)).toBeTruthy();
});
test('a lost connection keeps it open', async () => {
  api.mockRejectedValue(new ApiFailure('network', ''));
  await render(ui());
  await press(copy.seal.tap);
  expect(screen.getByText(copy.errors.network)).toBeTruthy();
  expect(button(copy.seal.tap)).toBeEnabled();
});
test('closed while your answer is on the way: nothing else is closed later', async () => {
  world.habits = [habitRow({ sealed: true })];
  world.habitOffers = [habitOfferRow({ id: 'o1', from_user: SAM, target: 5, cue: 'after work' })];
  let done!: (v: unknown) => void;
  api.mockReturnValue(new Promise((r) => { done = r; }));
  const r = await render(ui());
  await fireEvent.press(screen.getByRole('radio', { name: 'Now: 3x a week' }));
  await press(t.keep);
  expect(api).toHaveBeenCalledTimes(1);
  await press(copy.nav.close);
  await r.unmount();
  await act(async () => done({ status: 'sent', offerId: null }));
  await flushQueryUpdates();
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('your own time may begin with an idea', async () => {
  await render(ui());
  await press(t.suggest);
  await fireEvent.changeText(field(t.ownCue), 'after dinner');
  expect(field(t.ownCue).props.value).toBe('after dinner');
});
