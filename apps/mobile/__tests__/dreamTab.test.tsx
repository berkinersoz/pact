import { fireEvent, render, screen } from '@testing-library/react-native';
import Dream from '../app/(tabs)/dream';
import { copy } from '../src/copy';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, replace: jest.fn() }) }));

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
  },
}));

const season = (status: string): Row => ({
  id: 's1', couple_id: 'c1', dream_title: 'a weekend away', stamps_needed: 6, first_week_start: '2026-11-01', status, created_at: '',
});
const pact = (id: string, status: string, stamp: boolean | null): Row => ({ id, season_id: 's1', status, stamp });

function seed(seasonStatus: string, pacts: Row[]) {
  Object.keys(mockDb).forEach((k) => delete mockDb[k]);
  Object.assign(mockDb, { seasons: [season(seasonStatus)], pacts });
}

afterEach(flushQueryUpdates);
beforeEach(() => jest.clearAllMocks());
const ui = () => render(<Providers><Dream /></Providers>);
const t = copy.dreamTab;

test('8 slots, filled once per stamped settled pact, with the stamp count', async () => {
  seed('active', [
    pact('a', 'settled', true), pact('b', 'settled', false), pact('c', 'settled', true),
    pact('d', 'active', null), pact('e', 'settled', true),
  ]);
  await ui();
  expect(await screen.findByText(t.progress(3, 6))).toBeTruthy();
  expect(screen.getByText('a weekend away')).toBeTruthy();
  expect(screen.getAllByLabelText(/^Slot \d: stamped$/)).toHaveLength(3);
  expect(screen.getAllByLabelText(/^Slot \d: empty$/)).toHaveLength(5);
  expect(screen.queryByText(t.startNew)).toBeNull();
});

test('earned: celebrates the Dream and offers a new season', async () => {
  seed('earned', Array.from({ length: 6 }, (_, i) => pact(`p${i}`, 'settled', true)));
  await ui();
  expect(await screen.findByText(t.earned('a weekend away'))).toBeTruthy();
  expect(screen.getByText(t.progress(6, 6))).toBeTruthy();
  await fireEvent.press(screen.getByText(t.startNew));
  expect(mockPush).toHaveBeenCalledWith('/dream/new');
});

test('missed: a supportive message and a new season', async () => {
  seed('missed', [pact('a', 'settled', true), pact('b', 'settled', false)]);
  await ui();
  expect(await screen.findByText(t.missed)).toBeTruthy();
  await fireEvent.press(screen.getByText(t.startNew));
  expect(mockPush).toHaveBeenCalledWith('/dream/new');
});

test('no season yet: offers to start one', async () => {
  Object.keys(mockDb).forEach((k) => delete mockDb[k]);
  await ui();
  await fireEvent.press(await screen.findByText(t.startNew));
  expect(mockPush).toHaveBeenCalledWith('/dream/new');
});
