import { QueryClient, useQuery } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiFailure, type ErrorCode } from '../src/api';
import { copy } from '../src/copy';
import { queryKeys, type WeekRows } from '../src/queries';
import { useCheckIn } from '../src/useCheckIn';
import { checkinRow, coupleRow, ME } from '../test-rows';
import { flushQueryUpdates, Providers } from '../test-utils';

jest.mock('../src/supabase', () => ({ supabase: {} }));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn() }));
jest.mock('../src/queries', () => ({
  ...jest.requireActual('../src/queries'),
  useMe: () => ({ data: { userId: 'u1' } }),
  useCouple: () => ({ data: { couple: { id: 'c1' } } }),
}));
const { api } = jest.requireMock('../src/api') as { api: jest.Mock };

const today = '2026-12-31';
let server: WeekRows['checkins'];
const run = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity }, mutations: { gcTime: Infinity } } });
  const { result } = await renderHook(() => ({
    weeks: useQuery({ queryKey: [...queryKeys.weeks, coupleRow().id], queryFn: async (): Promise<WeekRows> => ({ weeks: [], habitWeeks: [], feelings: [], checkins: server }) }),
    act: useCheckIn(),
  }), { wrapper: ({ children }) => <Providers client={client}>{children}</Providers> });
  await flushQueryUpdates();
  return {
    days: () => result.current.weeks.data!.checkins.map((c) => `${c.habit_id} ${c.local_date}`),
    rows: () => result.current.weeks.data!.checkins,
    get act() { return result.current.act; },
  };
};
/** API answers by hand, in the order asked. */
type Call = { ok: (data: object) => Promise<void>; fail: (code: ErrorCode) => Promise<void> };
let calls: Call[];
const press = async (f: () => void) => { await act(async () => { f(); await new Promise((r) => setTimeout(r, 0)); }); };
const settle = async (f: () => void) => { await press(f); await flushQueryUpdates(); };
beforeEach(() => {
  server = []; calls = [];
  api.mockReset().mockImplementation(() => new Promise((ok, fail) => {
    calls.push({ ok: (data) => settle(() => ok(data)), fail: (code) => settle(() => fail(new ApiFailure(code, code))) });
  }));
});
afterEach(async () => { await flushQueryUpdates(); });
const h = { id: 'h1' }, other = { id: 'h2' };

test('done shows before the API answers, and sends the day that was on screen', async () => {
  const r = await run();
  await press(() => r.act.done(h, '2026-12-30'));
  expect(r.rows()).toMatchObject([{ habit_id: 'h1', local_date: '2026-12-30', user_id: ME, id: expect.stringMatching(/^saving:/) }]);
  expect(api.mock.calls).toEqual([['checkIn', { habitId: 'h1', localDate: '2026-12-30' }]]);
  server = [checkinRow('2026-12-30', { id: 'k1' })];
  await calls[0]!.ok({ checkinId: 'k1', count: 1, target: 3 });
  expect(r.rows()).toMatchObject([{ id: 'k1' }]);
  expect(r.act.failed).toBeNull();
});

test('undo shows at once and sends the id', async () => {
  server = [checkinRow(today, { id: 'k9' })];
  const r = await run();
  await press(() => r.act.undo(h, today));
  expect(r.days()).toEqual([]);
  expect(api.mock.calls).toEqual([['undoCheckIn', { checkinId: 'k9' }]]);
  server = [];
  await calls[0]!.ok({ count: 0 });
  expect(r.days()).toEqual([]);
});

test('a failed save takes back only itself, and trying again sends the same day', async () => {
  const r = await run();
  await press(() => { r.act.done(h, today); r.act.done(other, today); });
  await calls[0]!.fail('network');
  expect(r.days()).toEqual([`h2 ${today}`]);
  expect(r.act.failed).toMatchObject({ habitId: 'h1', date: today, message: copy.today.notSaved });
  await press(() => r.act.failed!.retry!());
  expect(r.act.failed).toBeNull();
  expect(api.mock.calls[2]).toEqual(['checkIn', { habitId: 'h1', localDate: today }]);
  expect(r.days()).toEqual([`h2 ${today}`, `h1 ${today}`]);
  await calls[1]!.ok({ checkinId: 'a' }); await calls[2]!.ok({ checkinId: 'b' });
});

test('a failed undo brings the check-in back with its photo', async () => {
  server = [checkinRow(today, { id: 'k9', photo_path: 'p.jpg' })];
  const r = await run();
  await press(() => r.act.undo(h, today));
  await calls[0]!.fail('network');
  expect(r.rows()).toMatchObject([{ id: 'k9', photo_path: 'p.jpg' }]);
});

test('undoing one with a photo asks first', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  server = [checkinRow(today, { id: 'k9', photo_path: 'p.jpg' })];
  const r = await run();
  await press(() => r.act.undo({ id: 'h1', name: 'Go for a run', photoPath: 'p.jpg' }, today));
  expect(alert.mock.calls[0]!.slice(0, 2)).toEqual(['Undo Go for a run?', copy.habit.undoPhotoLine]);
  expect(api).not.toHaveBeenCalled();
  await press(() => { alert.mock.calls[0]![2]![1]!.onPress!(); });
  expect(api).toHaveBeenCalledTimes(1);
  await calls[0]!.ok({ count: 0 });
});

test('undo during a save waits for its id', async () => {
  const r = await run();
  await press(() => { r.act.done(h, today); });
  await press(() => { r.act.undo(h, today); });
  expect(r.days()).toEqual([]);
  expect(api).toHaveBeenCalledTimes(1);
  await calls[0]!.ok({ checkinId: 'k1' });
  expect(api.mock.calls[1]).toEqual(['undoCheckIn', { checkinId: 'k1' }]);
  expect(r.days()).toEqual([]);
  await calls[1]!.ok({ count: 0 });
});

test('done, undo, done in a row ends as done, with one call', async () => {
  const r = await run();
  await press(() => { r.act.done(h, today); r.act.undo(h, today); r.act.done(h, today); r.act.done(h, today); });
  server = [checkinRow(today, { id: 'k1' })];
  await calls[0]!.ok({ checkinId: 'k1' });
  expect(api).toHaveBeenCalledTimes(1);
  expect(r.rows()).toMatchObject([{ id: 'k1' }]);
});

test('undoing one that is already gone is no failure', async () => {
  server = [checkinRow(today, { id: 'k9' })];
  const r = await run();
  await press(() => r.act.undo(h, today));
  server = [];
  await calls[0]!.fail('not_found');
  expect(r.act.failed).toBeNull();
  expect(r.days()).toEqual([]);
});

test.each([['week_finalized'], ['date_out_of_range'], ['not_sealed']] as const)('%s has its own sentence and no second try', async (code) => {
  const r = await run();
  await press(() => r.act.done(h, today));
  await calls[0]!.fail(code);
  expect(r.act.failed).toEqual({ habitId: 'h1', date: today, message: copy.errors[code], retry: null });
  expect(r.days()).toEqual([]);
  await press(() => r.act.dismiss());
  expect(r.act.failed).toBeNull();
});

test('a photo goes with the check-in, also when the day is done already', async () => {
  server = [checkinRow(today, { id: 'k9' })];
  const r = await run();
  let saved: unknown;
  await press(() => { void r.act.photo(h, today, 'c1/u1/a.jpg').then((x) => { saved = x; }); });
  expect(api.mock.calls).toEqual([['checkIn', { habitId: 'h1', localDate: today, photoPath: 'c1/u1/a.jpg' }]]);
  await calls[0]!.ok({ checkinId: 'k9' });
  expect(saved).toBeNull();
  await press(() => { void r.act.photo(h, today, 'c1/u1/a.jpg').then((x) => { saved = x; }); });
  await calls[1]!.fail('network');
  expect(saved).toBe(copy.errors.network);
});
