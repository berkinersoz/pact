import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { localDate } from '@pact/core';
import Week from '../app/(tabs)/week';
import { ApiFailure } from '../src/api';
import { copy } from '../src/copy';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }) }));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn() }));
jest.mock('../src/uploadProof', () => ({ uploadProof: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

type Row = Record<string, unknown>;
const mockDb: Record<string, Row[]> = {};
// A tiny in-memory stand-in for the supabase table API the app reads with.
function mockBuilder(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  const rows = () => (mockDb[table] ?? []).filter((r) => filters.every((f) => f(r)));
  const b: Record<string, unknown> = {
    select: () => b,
    order: () => b,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), b),
    limit: () => b,
    gt: (c: string, v: string) => (filters.push((r) => (r[c] as string) > v), b),
    in: (c: string, vs: unknown[]) => (filters.push((r) => vs.includes(r[c])), b),
    maybeSingle: async () => ({ data: rows()[0] ?? null, error: null }),
    then: (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve({ data: rows(), error: null }).then(res, rej),
  };
  return b;
}
jest.mock('../src/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1', email: 'me@x.io' } } } }) },
    from: (t: string) => mockBuilder(t),
    storage: { from: () => ({ createSignedUrl: async () => ({ data: { signedUrl: 'https://img/x.jpg' }, error: null }) }) },
  },
}));
const { api } = jest.requireMock('../src/api') as { api: jest.Mock };
const { uploadProof } = jest.requireMock('../src/uploadProof') as { uploadProof: jest.Mock };
const { launchImageLibraryAsync } = jest.requireMock('expo-image-picker') as { launchImageLibraryAsync: jest.Mock };

const TZ = 'Europe/London';
const today = localDate(new Date(), TZ);
const shift = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const weekStart = shift(today, -2);

const pact = (over: Row = {}): Row => ({
  id: 'p1', couple_id: 'c1', season_id: 's1', week_start: weekStart, status: 'active', revision: 1,
  activation_date: weekStart, signed_by: ['u1', 'u2'], settle_confirmed_by: [], settle_opens_at: '',
  finalize_at: new Date(Date.now() + 3 * 86_400_000).toISOString(), stamp: null, settled_at: null, created_at: '', ...over,
});
const habit = (id: string, user_id: string, title: string, target: number): Row => ({
  id, pact_id: 'p1', user_id, title, target_per_week: target, position: 0, created_at: '',
});
const checkin = (id: string, habit_id: string, user_id: string, local_date: string, photo_path: string | null = null): Row => ({
  id, habit_id, user_id, local_date, photo_path, created_at: '',
});

function seed(over: Partial<Record<string, Row[]>> = {}) {
  Object.keys(mockDb).forEach((k) => delete mockDb[k]);
  Object.assign(mockDb, {
    couples: [{ id: 'c1', timezone: TZ, settle_weekday: 0, settle_time: '18:00:00', is_premium: false, created_at: '' }],
    members: [
      { user_id: 'u1', couple_id: 'c1', display_name: 'Sam', created_at: '1' },
      { user_id: 'u2', couple_id: 'c1', display_name: 'Alex', created_at: '2' },
    ],
    seasons: [{ id: 's1', couple_id: 'c1', dream_title: 'Trip', stamps_needed: 6, first_week_start: shift(today, -30), status: 'active', created_at: '' }],
    pacts: [pact()],
    habits: [habit('h1', 'u1', 'Run', 3), habit('h2', 'u2', 'Read', 2)],
    checkins: [],
    reactions: [],
    rescues: [],
    ...over,
  });
}

const ui = (client?: QueryClient) => render(<Providers client={client}><Week /></Providers>);

afterEach(flushQueryUpdates);
beforeEach(() => {
  jest.clearAllMocks();
  api.mockReset();
  uploadProof.mockReset();
  launchImageLibraryAsync.mockReset();
  seed();
});

describe('which card the week tab shows', () => {
  test('no pact for this or next week: "Set up this week\'s pact" opens pact setup', async () => {
    seed({ pacts: [] });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.setupTitle));
    expect(mockPush).toHaveBeenCalledWith('/pact/setup');
  });

  test('a draft pact: "Finish your pact" opens pact setup', async () => {
    seed({ pacts: [pact({ status: 'draft', signed_by: [] })] });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.finishTitle));
    expect(mockPush).toHaveBeenCalledWith('/pact/setup');
  });

  test('without an active Dream the setup card becomes "Start a new Dream"', async () => {
    seed({ pacts: [], seasons: [] });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.dreamTitle));
    expect(mockPush).toHaveBeenCalledWith('/dream/new');
  });

  test("last week's pact still settling after midnight shows its settle card", async () => {
    // The week ended yesterday; settle opened 6 hours ago and the pact finalizes in 6 more.
    seed({
      pacts: [pact({
        id: 'p0', week_start: shift(today, -7), settle_opens_at: new Date(Date.now() - 6 * 3_600_000).toISOString(),
        finalize_at: new Date(Date.now() + 6 * 3_600_000).toISOString(),
      })],
    });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.settleTitle));
    expect(mockPush).toHaveBeenCalledWith('/settle/p0');
    // And this week can still be set up.
    expect(screen.getByText(copy.week.setupTitle)).toBeTruthy();
  });

  test('a past pact whose settle window has closed shows no settle card', async () => {
    seed({
      pacts: [pact({
        id: 'p0', week_start: shift(today, -7), settle_opens_at: new Date(Date.now() - 30 * 3_600_000).toISOString(),
        finalize_at: new Date(Date.now() - 1000).toISOString(),
      })],
    });
    await ui();
    await screen.findByText(copy.week.setupTitle);
    expect(screen.queryByText(copy.week.settleTitle)).toBeNull();
  });

  test('once this week is settled, next week can be set up', async () => {
    seed({ pacts: [pact({ status: 'settled' })] });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.nextTitle));
    expect(mockPush).toHaveBeenCalledWith('/pact/setup');
  });

  test('settle open on the current week also offers next week\'s setup, beside the settle card', async () => {
    seed({ pacts: [pact({ settle_opens_at: new Date(Date.now() - 3_600_000).toISOString() })] });
    await ui();
    expect(await screen.findByText(copy.week.settleTitle)).toBeTruthy();
    expect(screen.getByText(copy.week.nextTitle)).toBeTruthy();
  });

  test("a next-week draft the partner started shows \"Finish your pact\" once this week is settled", async () => {
    seed({ pacts: [pact({ status: 'settled' }), pact({ id: 'p2', week_start: shift(weekStart, 7), status: 'draft', signed_by: [] })] });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.finishTitle));
    expect(mockPush).toHaveBeenCalledWith('/pact/setup');
    expect(screen.queryByText(copy.week.nextTitle)).toBeNull();
  });

  test('mid-week there is no next-week card', async () => {
    await ui();
    await screen.findByText(copy.week.count(0, 3));
    expect(screen.queryByText(copy.week.nextTitle)).toBeNull();
  });

  test('the header gear opens settings', async () => {
    await ui();
    await fireEvent.press(await screen.findByLabelText(copy.week.settings));
    expect(mockPush).toHaveBeenCalledWith('/settings');
  });

  test("the current-pact query is keyed by today's date in the couple's time zone", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await ui(client);
    await screen.findByText(copy.week.count(0, 3));
    const keys = client.getQueryCache().findAll({ queryKey: ['pact', 'current'] }).map((q) => q.queryKey);
    expect(keys.some((k) => k.includes(today))).toBe(true);
  });
});

describe('habit cards', () => {
  test('shows my habits and my partner\'s, each as "count / target"', async () => {
    seed({ checkins: [checkin('k1', 'h1', 'u1', today), checkin('k2', 'h2', 'u2', today)] });
    await ui();
    expect(await screen.findByText('Run')).toBeTruthy();
    expect(screen.getByText('Read')).toBeTruthy();
    expect(screen.getByText(copy.week.count(1, 3))).toBeTruthy();
    expect(screen.getByText(copy.week.count(1, 2))).toBeTruthy();
    expect(screen.getByText(copy.week.partnerHeading('Alex'))).toBeTruthy();
  });

  test('tapping check-in shows a pending state, then the tick after the server responds', async () => {
    let finish!: () => void;
    api.mockImplementation(async (action: string) => {
      if (action !== 'checkIn') return {};
      await new Promise<void>((r) => { finish = r; });
      mockDb.checkins!.push(checkin('k1', 'h1', 'u1', today));
      return { checkinId: 'k1', count: 1, target: 3 };
    });
    await ui();
    await fireEvent.press(await screen.findByLabelText(copy.week.checkInLabel('Run')));
    expect(await screen.findByLabelText(copy.week.savingLabel('Run'))).toBeTruthy();
    expect(screen.queryByLabelText(copy.week.checkedLabel('Run'))).toBeNull();
    expect(api).toHaveBeenCalledWith('checkIn', { habitId: 'h1', localDate: today });
    await act(async () => finish());
    expect(await screen.findByLabelText(copy.week.checkedLabel('Run'))).toBeTruthy();
    expect(screen.getByText(copy.week.count(1, 3))).toBeTruthy();
  });

  test('failed check-in reverts and shows "Couldn\'t save. Tap to retry."', async () => {
    api.mockRejectedValue(new ApiFailure('network', 'offline'));
    await ui();
    await fireEvent.press(await screen.findByLabelText(copy.week.checkInLabel('Run')));
    expect(await screen.findByText("Couldn't save. Tap to retry.")).toBeTruthy();
    expect(screen.queryByLabelText(copy.week.checkedLabel('Run'))).toBeNull();
    expect(screen.queryByLabelText(copy.week.savingLabel('Run'))).toBeNull();
    expect(screen.getByLabelText(copy.week.checkInLabel('Run'))).toBeTruthy();
    expect(screen.getByText(copy.week.count(0, 3))).toBeTruthy();
    // Tapping the message retries.
    api.mockResolvedValue({ checkinId: 'k1', count: 1, target: 3 });
    await fireEvent.press(screen.getByText("Couldn't save. Tap to retry."));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText("Couldn't save. Tap to retry.")).toBeNull());
  });

  test('a check-in refused with week_finalized says so instead of "Tap to retry"', async () => {
    api.mockRejectedValue(new ApiFailure('week_finalized', 'done'));
    await ui();
    await fireEvent.press(await screen.findByLabelText(copy.week.checkInLabel('Run')));
    expect(await screen.findByText(copy.errors.week_finalized)).toBeTruthy();
    expect(screen.queryByText("Couldn't save. Tap to retry.")).toBeNull();
  });

  test('an earlier day of the week can be ticked; days before activation and future days cannot', async () => {
    seed({ pacts: [pact({ activation_date: shift(today, -1) })] });
    api.mockResolvedValue({ checkinId: 'k1', count: 1, target: 3 });
    await ui();
    const yesterday = await screen.findByLabelText(copy.week.dayLabel('Run', shift(today, -1)));
    const before = screen.getByLabelText(copy.week.dayLabel('Run', shift(today, -2)));
    const future = screen.getByLabelText(copy.week.dayLabel('Run', shift(today, 1)));
    expect(before.props.accessibilityState.disabled).toBe(true);
    expect(future.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(yesterday);
    await waitFor(() => expect(api).toHaveBeenCalledWith('checkIn', { habitId: 'h1', localDate: shift(today, -1) }));
  });

  test('tapping my own ticked day asks first, then undoes it', async () => {
    seed({ checkins: [checkin('k1', 'h1', 'u1', today)] });
    api.mockResolvedValue({ count: 0 });
    await ui();
    await fireEvent.press(await screen.findByLabelText(copy.week.checkedLabel('Run')));
    expect(screen.getByText(copy.week.undoTitle)).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText(copy.week.undoKeep));
    expect(screen.queryByText(copy.week.undoTitle)).toBeNull();
    await fireEvent.press(screen.getByLabelText(copy.week.checkedLabel('Run')));
    await fireEvent.press(screen.getByText(copy.week.undoYes));
    await waitFor(() => expect(api).toHaveBeenCalledWith('undoCheckIn', { checkinId: 'k1' }));
  });
});

describe('reactions', () => {
  test("partner's check-in shows a reaction picker with the five emoji", async () => {
    seed({ checkins: [checkin('k2', 'h2', 'u2', today)] });
    api.mockResolvedValue({});
    await ui();
    for (const e of ['❤️', '🔥', '👏', '😂', '💪']) {
      expect(await screen.findByLabelText(copy.week.reactLabel(e))).toBeTruthy();
    }
    await fireEvent.press(screen.getByLabelText(copy.week.reactLabel('🔥')));
    await waitFor(() => expect(api).toHaveBeenCalledWith('react', { checkinId: 'k2', emoji: '🔥' }));
  });

  test('my own check-in has no picker; it shows my partner\'s reaction', async () => {
    seed({
      checkins: [checkin('k1', 'h1', 'u1', today)],
      reactions: [{ checkin_id: 'k1', user_id: 'u2', emoji: '💪', created_at: '' }],
    });
    await ui();
    expect(await screen.findByText(copy.week.reactedWith('Alex', '💪'))).toBeTruthy();
    expect(screen.queryByLabelText(copy.week.reactLabel('🔥'))).toBeNull();
  });
});

describe('rescue', () => {
  test('appears only while my partner is behind on a habit', async () => {
    await ui();
    expect(await screen.findByText(copy.week.rescue('Alex'))).toBeTruthy();
  });

  test('is hidden when my partner is on target', async () => {
    seed({ checkins: [checkin('k2', 'h2', 'u2', shift(today, -1)), checkin('k3', 'h2', 'u2', today)] });
    await ui();
    await screen.findByText(copy.week.count(2, 2));
    expect(screen.queryByText(copy.week.rescue('Alex'))).toBeNull();
  });

  test('opens a sheet that needs an act of care of 1 to 140 characters', async () => {
    api.mockResolvedValue({ rescueId: 'r1' });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.rescue('Alex')));
    const send = () => screen.getByLabelText(copy.week.rescueSend);
    const input = screen.getByLabelText(copy.week.rescueActLabel);
    expect(send().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(input, '   ');
    expect(send().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(input, 'x'.repeat(141));
    expect(send().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(input, 'Cook dinner for you');
    expect(send().props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(send());
    await waitFor(() => expect(api).toHaveBeenCalledWith('rescue', { pactId: 'p1', act: 'Cook dinner for you' }));
    await waitFor(() => expect(screen.queryByLabelText(copy.week.rescueActLabel)).toBeNull());
  });

  test('a refused rescue shows its message and keeps the sheet open', async () => {
    api.mockRejectedValue(new ApiFailure('rescue_not_allowed', 'nope'));
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.rescue('Alex')));
    await fireEvent.changeText(screen.getByLabelText(copy.week.rescueActLabel), 'Dishes');
    await fireEvent.press(screen.getByLabelText(copy.week.rescueSend));
    expect(await screen.findByText(copy.errors.rescue_not_allowed)).toBeTruthy();
    expect(screen.getByLabelText(copy.week.rescueActLabel)).toBeTruthy();
  });
});

describe('proof photos', () => {
  const picked = { canceled: false, assets: [{ uri: 'file:///p.jpg' }] };

  test('"Add photo" on today\'s check-in uploads and re-sends the check-in with the photo path', async () => {
    seed({ checkins: [checkin('k1', 'h1', 'u1', today)] });
    launchImageLibraryAsync.mockResolvedValue(picked);
    uploadProof.mockResolvedValue('c1/u1/abc.jpg');
    api.mockResolvedValue({ checkinId: 'k1', count: 1, target: 3 });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.addPhoto));
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('checkIn', { habitId: 'h1', localDate: today, photoPath: 'c1/u1/abc.jpg' }));
    expect(uploadProof).toHaveBeenCalledWith('c1', 'u1', 'file:///p.jpg');
  });

  test('cancelling the picker does nothing', async () => {
    seed({ checkins: [checkin('k1', 'h1', 'u1', today)] });
    launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null });
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.addPhoto));
    await waitFor(() => expect(launchImageLibraryAsync).toHaveBeenCalled());
    expect(uploadProof).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });

  test('an upload failure shows the retry message', async () => {
    seed({ checkins: [checkin('k1', 'h1', 'u1', today)] });
    launchImageLibraryAsync.mockResolvedValue(picked);
    uploadProof.mockRejectedValue(new Error('boom'));
    await ui();
    await fireEvent.press(await screen.findByText(copy.week.addPhoto));
    expect(await screen.findByText(copy.week.photoFailed)).toBeTruthy();
  });

  test('no "Add photo" once the check-in has a photo', async () => {
    seed({ checkins: [checkin('k1', 'h1', 'u1', today, 'c1/u1/abc.jpg')] });
    await ui();
    await screen.findByLabelText(copy.week.checkedLabel('Run'));
    expect(screen.queryByText(copy.week.addPhoto)).toBeNull();
  });

  test('the button is hidden where image picking is not supported (web)', async () => {
    seed({ checkins: [checkin('k1', 'h1', 'u1', today)] });
    const spy = jest.replaceProperty(Platform, 'OS', 'web');
    await ui();
    await screen.findByLabelText(copy.week.checkedLabel('Run'));
    expect(screen.queryByText(copy.week.addPhoto)).toBeNull();
    spy.restore();
  });
});
