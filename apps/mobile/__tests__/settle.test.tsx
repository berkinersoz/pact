import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import History from '../app/(tabs)/history';
import Week from '../app/(tabs)/week';
import Settle from '../app/settle/[pactId]';
import { copy } from '../src/copy';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn() }),
  useLocalSearchParams: () => ({ pactId: 'p1' }),
}));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn() }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
let mockNow = new Date('2026-12-13T18:30:00Z');
jest.mock('../src/clock', () => ({ now: () => mockNow, SETTLE_POLL_MS: 20 }));

type Row = Record<string, unknown>;
const mockDb: Record<string, Row[]> = {};
function mockBuilder(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  const rows = () => (mockDb[table] ?? []).filter((r) => filters.every((f) => f(r)));
  const b: Record<string, unknown> = {
    select: () => b,
    order: () => b,
    limit: () => b,
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), b),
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

const pact = (over: Row = {}): Row => ({
  id: 'p1', couple_id: 'c1', season_id: 's1', week_start: '2026-12-07', status: 'active', revision: 1,
  activation_date: '2026-12-07', signed_by: ['u1', 'u2'], settle_confirmed_by: [],
  settle_opens_at: '2026-12-13T18:00:00Z', finalize_at: '2026-12-14T12:00:00Z', stamp: null, settled_at: null,
  created_at: '', ...over,
});
const result = (pact_id: string, user_id: string, outcome: string, forfeit_item_id: string | null, forfeit_status: string): Row => ({
  pact_id, user_id, outcome, forfeit_item_id, forfeit_status, served_at: null, created_at: '',
});

function seed(over: Partial<Record<string, Row[]>> = {}) {
  Object.keys(mockDb).forEach((k) => delete mockDb[k]);
  Object.assign(mockDb, {
    couples: [{ id: 'c1', timezone: 'UTC', settle_weekday: 0, settle_time: '18:00:00', is_premium: false, created_at: '' }],
    members: [
      { user_id: 'u1', couple_id: 'c1', display_name: 'Sam', created_at: '1' },
      { user_id: 'u2', couple_id: 'c1', display_name: 'Alex', created_at: '2' },
    ],
    pacts: [pact()],
    habits: [], checkins: [], reactions: [], rescues: [], week_results: [],
    forfeit_items: [{ id: 'f1', couple_id: 'c1', title: 'Cook dinner', is_preset: true }],
    ...over,
  });
}

const ui = (el: React.ReactElement) => render(<Providers>{el}</Providers>);
const t = copy.settle;
const preview = (over: Row = {}) => ({
  finalized: true,
  preview: {
    results: { u1: { outcome: 'delivered', forfeitItemId: null }, u2: { outcome: 'owes', forfeitItemId: 'f1' } },
    rescueOutcomes: {}, debtsCreated: [], debtsRepaid: [], stamp: false, ...over,
  },
});

afterEach(flushQueryUpdates);
beforeEach(() => {
  jest.clearAllMocks();
  api.mockReset();
  mockNow = new Date('2026-12-13T18:30:00Z');
  seed();
});

describe('week tab settle banner', () => {
  // The week tab picks its pact by the real date; only the banner reads the injected clock.
  beforeEach(() => {
    const d = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
    seed({ pacts: [pact({ week_start: d, activation_date: d })], habits: [{ id: 'h1', pact_id: 'p1', user_id: 'u1', title: 'Run', target_per_week: 3, position: 0, created_at: '' }] });
  });
  test('shows from settle_opens_at and opens the reveal', async () => {
    mockNow = new Date('2026-12-13T18:00:00Z');
    await ui(<Week />);
    await fireEvent.press(await screen.findByText(copy.week.settleTitle));
    expect(mockPush).toHaveBeenCalledWith('/settle/p1');
  });

  test('is absent before settle_opens_at', async () => {
    mockNow = new Date('2026-12-13T17:59:59Z');
    await ui(<Week />);
    await screen.findByText(copy.week.myHeading);
    expect(screen.queryByText(copy.week.settleTitle)).toBeNull();
  });
});

describe('reveal', () => {
  test('nothing is confirmed until the button is pressed', async () => {
    await ui(<Settle />);
    await screen.findByText(t.confirm);
    expect(api).not.toHaveBeenCalled();
  });

  test('shows each outcome in sequence; no stamp when stamp is false', async () => {
    api.mockResolvedValue(preview());
    await ui(<Settle />);
    await fireEvent.press(await screen.findByText(t.confirm));
    expect(api).toHaveBeenCalledWith('confirmSettle', { pactId: 'p1' });
    expect(await screen.findByText(t.delivered)).toBeTruthy();
    expect(screen.queryByText(t.owes('Cook dinner'))).toBeNull();
    await fireEvent.press(screen.getByText(t.next));
    expect(screen.getByText(t.owes('Cook dinner'))).toBeTruthy();
    expect(screen.queryByText(t.stamp)).toBeNull();
    expect(screen.queryByText(t.next)).toBeNull();
  });

  test('"Stamp earned" appears only when stamp is true', async () => {
    api.mockResolvedValue(preview({
      results: { u1: { outcome: 'delivered', forfeitItemId: null }, u2: { outcome: 'delivered', forfeitItemId: null } },
      stamp: true,
    }));
    await ui(<Settle />);
    await fireEvent.press(await screen.findByText(t.confirm));
    await screen.findByText(t.next);
    expect(screen.queryByText(t.stamp)).toBeNull();
    await fireEvent.press(screen.getByText(t.next));
    expect(screen.getByText(t.stamp)).toBeTruthy();
  });

  test('a rescued partner reads "Rescued by {partner}"', async () => {
    api.mockResolvedValue(preview({
      results: { u1: { outcome: 'rescued', forfeitItemId: null }, u2: { outcome: 'delivered', forfeitItemId: null } },
    }));
    await ui(<Settle />);
    await fireEvent.press(await screen.findByText(t.confirm));
    expect(await screen.findByText(t.rescuedBy('Alex'))).toBeTruthy();
  });

  test('not finalised: the button reads "Waiting for {partner}" until the pact settles', async () => {
    api.mockResolvedValue({ ...preview(), finalized: false });
    await ui(<Settle />);
    await fireEvent.press(await screen.findByText(t.confirm));
    const waiting = await screen.findByText(t.waiting('Alex'));
    expect(waiting).toBeTruthy();
    expect(screen.getByRole('button', { name: t.waiting('Alex') })).toBeDisabled();
    mockDb.pacts = [pact({ status: 'settled', stamp: false, settle_confirmed_by: ['u1', 'u2'] })];
    mockDb.week_results = [result('p1', 'u1', 'delivered', null, 'none'), result('p1', 'u2', 'owes', 'f1', 'owed')];
    await waitFor(() => expect(screen.queryByText(t.waiting('Alex'))).toBeNull());
    expect(screen.getByText(t.done)).toBeTruthy();
  });

  test('a pact I already confirmed shows waiting without pressing again', async () => {
    seed({ pacts: [pact({ settle_confirmed_by: ['u1'] })] });
    await ui(<Settle />);
    expect(await screen.findByText(t.waiting('Alex'))).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  test('a re-entered waiting screen keeps polling and reveals from the start when the partner settles', async () => {
    seed({ pacts: [pact({ settle_confirmed_by: ['u1'] })] });
    await ui(<Settle />);
    expect(await screen.findByText(t.waiting('Alex'))).toBeTruthy();
    expect(screen.queryByText(t.delivered)).toBeNull();
    mockDb.pacts = [pact({ status: 'settled', stamp: true, settle_confirmed_by: ['u1', 'u2'] })];
    mockDb.week_results = [result('p1', 'u1', 'delivered', null, 'none'), result('p1', 'u2', 'delivered', null, 'none')];
    expect(await screen.findByText(t.delivered)).toBeTruthy();
    expect(screen.queryByText(t.waiting('Alex'))).toBeNull();
    expect(screen.queryByText(t.stamp)).toBeNull();
    await fireEvent.press(screen.getByText(t.next));
    expect(screen.getByText(t.stamp)).toBeTruthy();
  });

  test('a non-final confirm does not step through a preview', async () => {
    api.mockResolvedValue({ ...preview(), finalized: false });
    await ui(<Settle />);
    await fireEvent.press(await screen.findByText(t.confirm));
    await screen.findByText(t.waiting('Alex'));
    expect(screen.queryByText(t.delivered)).toBeNull();
    expect(screen.queryByText(t.next)).toBeNull();
  });

  test('a partner-driven settle refreshes history and the season stamps', async () => {
    seed({ pacts: [pact({ settle_confirmed_by: ['u1'] })], seasons: [{ id: 's1', couple_id: 'c1', status: 'active', created_at: '' }] });
    const { QueryClient } = jest.requireActual('@tanstack/react-query');
    const spy = jest.spyOn(QueryClient.prototype, 'invalidateQueries');
    await ui(<Settle />);
    await screen.findByText(t.waiting('Alex'));
    spy.mockClear();
    mockDb.pacts = [pact({ status: 'settled', stamp: true, settle_confirmed_by: ['u1', 'u2'] })];
    mockDb.week_results = [result('p1', 'u1', 'delivered', null, 'none'), result('p1', 'u2', 'delivered', null, 'none')];
    await screen.findByText(t.delivered);
    const keys = spy.mock.calls.map((c: any[]) => JSON.stringify(c[0].queryKey));
    expect(keys).toEqual(expect.arrayContaining([JSON.stringify(['results']), JSON.stringify(['season']), JSON.stringify(['pact'])]));
    spy.mockRestore();
  });

  test('a settled pact shows its stored result at once', async () => {
    seed({
      pacts: [pact({ status: 'settled', stamp: false })],
      week_results: [result('p1', 'u1', 'delivered', null, 'none'), result('p1', 'u2', 'owes', 'f1', 'owed')],
    });
    await ui(<Settle />);
    expect(await screen.findByText(t.delivered)).toBeTruthy();
    expect(screen.queryByText(t.confirm)).toBeNull();
  });

  test('a failed confirm shows an error and keeps the button', async () => {
    api.mockRejectedValue(new (jest.requireActual('../src/api').ApiFailure)('settle_not_open', 'x', 409));
    await ui(<Settle />);
    await fireEvent.press(await screen.findByText(t.confirm));
    expect(await screen.findByText(copy.errors.settle_not_open)).toBeTruthy();
    expect(screen.getByText(t.confirm)).toBeTruthy();
  });
});

describe('history', () => {
  const settled = (id: string, weekStart: string): Row => pact({ id, week_start: weekStart, status: 'settled', stamp: false });

  test('lists settled weeks newest first with both outcomes', async () => {
    seed({
      pacts: [settled('p1', '2026-11-30'), settled('p2', '2026-12-07'), pact({ id: 'p3', week_start: '2026-12-14' })],
      week_results: [
        result('p1', 'u1', 'delivered', null, 'none'), result('p1', 'u2', 'delivered', null, 'none'),
        result('p2', 'u1', 'delivered', null, 'none'), result('p2', 'u2', 'rescued', null, 'none'),
      ],
    });
    await ui(<History />);
    const weeks = await screen.findAllByText(/^Week of /);
    expect(weeks.map((w) => w.props.children)).toEqual([copy.history.week('2026-12-07'), copy.history.week('2026-11-30')]);
    expect(screen.getByText(t.rescuedBy('Sam'))).toBeTruthy();
  });

  test('the receiver sees "Mark as served" on an owed forfeit and it calls serveForfeit', async () => {
    seed({
      pacts: [settled('p1', '2026-12-07')],
      week_results: [result('p1', 'u1', 'delivered', null, 'none'), result('p1', 'u2', 'owes', 'f1', 'owed')],
    });
    api.mockResolvedValue({});
    await ui(<History />);
    expect(await screen.findByText(t.owes('Cook dinner'))).toBeTruthy();
    await fireEvent.press(screen.getByText(copy.history.markServed));
    expect(api).toHaveBeenCalledWith('serveForfeit', { pactId: 'p1' });
  });

  test('the one who owes does not see "Mark as served"', async () => {
    seed({
      pacts: [settled('p1', '2026-12-07')],
      week_results: [result('p1', 'u1', 'owes', 'f1', 'owed'), result('p1', 'u2', 'delivered', null, 'none')],
    });
    await ui(<History />);
    expect(await screen.findByText(t.owes('Cook dinner'))).toBeTruthy();
    expect(screen.queryByText(copy.history.markServed)).toBeNull();
  });

  test('a served forfeit shows "Served" and no button', async () => {
    seed({
      pacts: [settled('p1', '2026-12-07')],
      week_results: [result('p1', 'u1', 'delivered', null, 'none'), result('p1', 'u2', 'owes', 'f1', 'served')],
    });
    await ui(<History />);
    expect(await screen.findByText(copy.history.served)).toBeTruthy();
    expect(screen.queryByText(copy.history.markServed)).toBeNull();
  });

  test('empty state', async () => {
    seed({ pacts: [] });
    await ui(<History />);
    expect(await screen.findByText(copy.history.empty)).toBeTruthy();
  });
});
