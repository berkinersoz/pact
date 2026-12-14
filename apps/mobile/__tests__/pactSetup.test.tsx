import { addWeeks, daysLeftInWeek, localDate, setupWeekOptions, weekEnd, weekStartFor } from '@pact/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import PactSetup from '../app/pact/setup';
import { ApiFailure } from '../src/api';
import { copy } from '../src/copy';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, back: jest.fn(), push: jest.fn() }) }));
jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn(async () => ({})) }));

const mockTz = 'Europe/London';
const today = localDate(new Date(), mockTz);
// A settle weekday three days from today, so today is never the last day of the week and two weeks are offered.
const mockSettleWeekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 3) % 7;
const shift = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

type Setup = { pacts: unknown[]; draft: unknown; commitments: unknown[]; habits: unknown[] };
let mockPremium = false;
let mockSetup: Setup;
let mockSeason: unknown;
const mockRefetch = jest.fn();
let mockSetupOptions: { refetchInterval?: unknown } | undefined;
jest.mock('../src/queries', () => ({
  ...jest.requireActual('../src/queries'),
  useMe: () => ({ data: { userId: 'u1', email: null, member: null } }),
  useCouple: () => ({
    data: {
      couple: { id: 'c1', timezone: mockTz, settle_weekday: mockSettleWeekday, settle_time: '18:00:00', is_premium: mockPremium },
      members: [],
      partner: { user_id: 'u2', display_name: 'Alex' },
    },
  }),
  useSeason: () => ({ data: mockSeason, isError: false, isPending: false }),
  usePactWeekStarts: () => ({ data: [], isError: false }),
  useActiveForfeits: () => ({ data: [{ couple_id: 'c1', id: 'f1', title: 'Give a back rub' }, { couple_id: 'c1', id: 'f2', title: 'Cook dinner' }] }),
  useSetupPact: (o?: { refetchInterval?: unknown }) => {
    mockSetupOptions = o;
    return { data: mockSetup, isError: false, refetch: mockRefetch };
  },
}));
const { api } = jest.requireMock('../src/api') as { api: jest.Mock };

const pact = (over: object = {}) => ({
  id: 'p1', couple_id: 'c1', season_id: 's1', week_start: shift(today, -3), status: 'draft', revision: 4,
  activation_date: null, signed_by: [], settle_confirmed_by: [], settle_opens_at: '', finalize_at: '',
  stamp: null, settled_at: null, created_at: '', ...over,
});
const habit = (user_id: string, title: string, target = 3) => ({
  id: `h-${user_id}-${title}`, pact_id: 'p1', user_id, title, target_per_week: target, position: 0, created_at: '',
});
const empty = (): Setup => ({ pacts: [], draft: null, commitments: [], habits: [] });
const withDraft = (draft: object, commitments: object[], habits: object[]): Setup => ({
  pacts: [draft], draft, commitments, habits,
});
const bothSaved = (over: object = {}) =>
  withDraft(pact(over), [
    { pact_id: 'p1', user_id: 'u1', forfeit_item_id: 'f1' },
    { pact_id: 'p1', user_id: 'u2', forfeit_item_id: 'f2' },
  ], [habit('u1', 'Run'), habit('u2', 'Read')]);

afterEach(flushQueryUpdates);

beforeEach(() => {
  jest.clearAllMocks();
  api.mockReset();
  api.mockResolvedValue({});
  mockRefetch.mockReset();
  mockPremium = false;
  mockSetup = empty();
  mockSeason = { id: 's1', status: 'active', first_week_start: shift(today, -14) };
  mockSetupOptions = undefined;
});

const ui = () => render(<Providers><PactSetup /></Providers>);

describe('Dream season', () => {
  test('without an active Dream the form is replaced by a "Start a new Dream" button', async () => {
    mockSeason = { id: 's1', status: 'missed', first_week_start: shift(today, -14) };
    await ui();
    expect(screen.queryByLabelText(copy.pact.habitLabel(1))).toBeNull();
    await fireEvent.press(screen.getByText(copy.pact.startDream));
    expect(mockReplace).toHaveBeenCalledWith('/dream/new');
  });

  test('no Dream at all behaves the same', async () => {
    mockSeason = null;
    await ui();
    expect(screen.getByText(copy.pact.noSeasonTitle)).toBeTruthy();
  });

  test("only weeks inside the Dream's 8 weeks are offered", async () => {
    // The Dream's week 8 is the current week: next week is outside it, so there is no week choice.
    const current = weekStartFor(today, mockSettleWeekday);
    mockSeason = { id: 's1', status: 'active', first_week_start: addWeeks(current, -7) };
    await ui();
    expect(screen.queryByText(copy.pact.weekHeading)).toBeNull();
    expect(screen.getByText(copy.pact.range(current, weekEnd(current)))).toBeTruthy();
  });

  test('a Dream with no week left inside it offers nothing', async () => {
    mockSeason = { id: 's1', status: 'active', first_week_start: addWeeks(weekStartFor(today, mockSettleWeekday), -8) };
    await ui();
    expect(screen.getByText(copy.pact.noWeek)).toBeTruthy();
  });
});

describe('habits', () => {
  test('free tier hides "Add habit" after one habit; premium allows three', async () => {
    await ui();
    expect(screen.queryByText(copy.pact.addHabit)).toBeNull();
    expect(screen.getAllByLabelText(copy.pact.habitLabel(1))).toHaveLength(1);
  });

  test('premium adds habits up to three', async () => {
    mockPremium = true;
    await ui();
    await fireEvent.press(screen.getByText(copy.pact.addHabit));
    await fireEvent.press(screen.getByText(copy.pact.addHabit));
    expect(screen.getByLabelText(copy.pact.habitLabel(3))).toBeTruthy();
    expect(screen.queryByText(copy.pact.addHabit)).toBeNull();
  });

  test('the target stepper stops at the days left in the week', async () => {
    // Week began 3 days ago: today and the 3 days after it are left.
    const draft = pact();
    mockSetup = withDraft(draft, [], []);
    await ui();
    const left = daysLeftInWeek(draft.week_start, today);
    expect(left).toBe(4);
    const more = screen.getByLabelText(copy.pact.targetMore(1));
    for (let i = 0; i < 9; i++) await fireEvent.press(more);
    expect(screen.getByLabelText(copy.pact.targetLabel(1)).props.children).toBe(left);
    const less = screen.getByLabelText(copy.pact.targetLess(1));
    for (let i = 0; i < 9; i++) await fireEvent.press(less);
    expect(screen.getByLabelText(copy.pact.targetLabel(1)).props.children).toBe(1);
  });
});

describe('forfeit picker and saving', () => {
  test('lists only active forfeits and saves habits with the chosen forfeit', async () => {
    mockSetup = withDraft(pact({ week_start: shift(today, 2) }), [], []);
    await ui();
    expect(screen.getByLabelText('Give a back rub')).toBeTruthy();
    expect(screen.getByLabelText('Cook dinner')).toBeTruthy();
    expect(screen.queryByLabelText('Do the dishes')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText(copy.pact.habitLabel(1)), '  Run  ');
    await fireEvent.press(screen.getByLabelText(copy.pact.targetMore(1)));
    await fireEvent.press(screen.getByLabelText('Cook dinner'));
    await fireEvent.press(screen.getByText(copy.pact.save));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('saveDraft', {
        weekStart: shift(today, 2),
        habits: [{ title: 'Run', targetPerWeek: 4 }],
        forfeitItemId: 'f2',
      }),
    );
  });

  test('saving needs a title and a forfeit', async () => {
    await ui();
    await fireEvent.press(screen.getByText(copy.pact.save));
    expect(api).not.toHaveBeenCalled();
  });

  test('with two week options the user picks "This week" or "Next week"', async () => {
    await ui();
    const options = setupWeekOptions(today, mockSettleWeekday, []);
    expect(options).toHaveLength(2);
    expect(options[0]).toBe(weekStartFor(today, mockSettleWeekday));
    expect(screen.getByText(copy.pact.thisWeek)).toBeTruthy();
    await fireEvent.press(screen.getByText(copy.pact.nextWeek));
    expect(screen.getByText(copy.pact.range(options[1]!, weekEnd(options[1]!)))).toBeTruthy();
    expect(options[1]).toBe(addWeeks(options[0]!, 1));
    await fireEvent.changeText(screen.getByLabelText(copy.pact.habitLabel(1)), 'Run');
    await fireEvent.press(screen.getByLabelText('Give a back rub'));
    await fireEvent.press(screen.getByText(copy.pact.save));
    await flushQueryUpdates();
    expect(api.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ weekStart: options[1] }));
  });

  test.each([
    ['limit_exceeded', copy.pact.limitExceeded],
    ['target_too_high', copy.errors.target_too_high],
    ['forfeit_not_active', copy.errors.forfeit_not_active],
    ['date_out_of_range', copy.errors.date_out_of_range],
    ['partner_missing', copy.errors.partner_missing],
  ] as const)('a %s error from saveDraft shows clear copy', async (code, text) => {
    api.mockRejectedValue(new ApiFailure(code, 'x', 400));
    await ui();
    await fireEvent.changeText(screen.getByLabelText(copy.pact.habitLabel(1)), 'Run');
    await fireEvent.press(screen.getByLabelText('Give a back rub'));
    await fireEvent.press(screen.getByText(copy.pact.save));
    expect(await screen.findByText(text)).toBeTruthy();
  });
});

describe('signing', () => {
  test('"Sign the pact" is disabled until the partner has saved, with a waiting message', async () => {
    mockSetup = withDraft(pact(), [{ pact_id: 'p1', user_id: 'u1', forfeit_item_id: 'f1' }], [habit('u1', 'Run')]);
    await ui();
    expect(screen.getByText('Waiting for Alex to add their habits')).toBeTruthy();
    await fireEvent.press(screen.getByText(copy.pact.sign));
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByLabelText(copy.pact.sign).props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  });

  test('polls the pact every 5 s while waiting and stops once it is active', async () => {
    mockSetup = withDraft(pact(), [{ pact_id: 'p1', user_id: 'u1', forfeit_item_id: 'f1' }], [habit('u1', 'Run')]);
    await ui();
    expect(mockSetupOptions?.refetchInterval).toBe(5000);
  });

  test('both sides saved: signs with the displayed revision and routes to the week once active', async () => {
    mockSetup = bothSaved();
    mockRefetch.mockResolvedValue({ data: mockSetup });
    api.mockResolvedValue({ status: 'active' });
    await ui();
    expect(screen.getByText(copy.pact.partnerHabit('Read', 3))).toBeTruthy();
    await fireEvent.press(screen.getByText(copy.pact.sign));
    await waitFor(() => expect(api).toHaveBeenCalledWith('signPact', { pactId: 'p1', revision: 4 }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/week'));
  });

  test('after I sign first, waits for the partner and routes when the pact turns active', async () => {
    mockSetup = bothSaved({ signed_by: ['u1'] });
    const view = await ui();
    expect(screen.getByText(copy.pact.waitingForPartnerSign('Alex'))).toBeTruthy();
    expect(screen.queryByText(copy.pact.sign)).toBeNull();
    expect(mockReplace).not.toHaveBeenCalled();

    mockSetup = { ...empty(), pacts: [pact({ status: 'active', signed_by: ['u1', 'u2'] })] };
    await view.rerender(<Providers><PactSetup /></Providers>);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(tabs)/week'));
    expect(mockSetupOptions?.refetchInterval).toBe(false);
  });

  test('a pact_locked error refetches and says the partner changed the pact', async () => {
    mockSetup = bothSaved();
    mockRefetch.mockResolvedValue({ data: mockSetup });
    api.mockRejectedValue(new ApiFailure('pact_locked', 'The pact changed.', 409));
    await ui();
    await fireEvent.press(screen.getByText(copy.pact.sign));
    expect(await screen.findByText('Your partner changed the pact. Take a look and sign again.')).toBeTruthy();
    expect(mockRefetch).toHaveBeenCalled();
  });

  test('if the pact changed since it was displayed, it is not signed', async () => {
    mockSetup = bothSaved();
    mockRefetch.mockResolvedValue({ data: bothSaved({ revision: 5 }) });
    await ui();
    await fireEvent.press(screen.getByText(copy.pact.sign));
    expect(await screen.findByText(copy.errors.pact_locked)).toBeTruthy();
    expect(api).not.toHaveBeenCalledWith('signPact', expect.anything());
  });

  test('unsaved edits block signing', async () => {
    mockSetup = bothSaved();
    await ui();
    await fireEvent.changeText(screen.getByLabelText(copy.pact.habitLabel(1)), 'Swim');
    expect(screen.getByText(copy.pact.unsaved)).toBeTruthy();
    await fireEvent.press(screen.getByText(copy.pact.sign));
    expect(api).not.toHaveBeenCalled();
  });
});
