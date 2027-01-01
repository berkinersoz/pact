import { QueryClient } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react-native';
import { dreamRow, habitOfferRow, SAM } from '../test-rows';
import { flushQueryUpdates, Providers } from '../test-utils';
import { resetWorld, world } from '../test-world';
import { useFollow } from '../src/useFollow';

let mockPath = '/today';
jest.mock('expo-router', () => ({ usePathname: () => mockPath }));
jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
const mockAsked: Record<string, unknown> = {};
jest.mock('../src/queries', () => {
  const all = require('../test-world').queriesWith(jest.requireActual('../src/queries'));
  const noting = (name: string) => (o?: { refetchInterval?: unknown }) => { if (o) mockAsked[name] = o.refetchInterval; return all[name](); };
  return { ...all, useCouple: noting('useCouple'), useDreams: noting('useDreams'), useHabits: noting('useHabits'), useHabitOffers: noting('useHabitOffers') };
});

beforeEach(() => { resetWorld(); mockPath = '/today'; });
afterEach(flushQueryUpdates);
const run = (client = new QueryClient()) => renderHook(() => useFollow(), { wrapper: ({ children }) => <Providers client={client}>{children}</Providers> });

test('alone it looks for the partner; together, for their Dream or their answer; then it rests', async () => {
  world.partner = null;
  const { rerender } = await run();
  expect(mockAsked).toMatchObject({ useCouple: 15_000, useDreams: false });
  resetWorld();
  await rerender({});
  expect(mockAsked).toMatchObject({ useCouple: false, useDreams: 15_000 });
  world.dreams = { dreams: [dreamRow({ status: 'waiting' })], offers: [] };
  await rerender({});
  expect(mockAsked.useDreams).toBe(15_000);
  world.dreams = { dreams: [dreamRow()], offers: [] };
  await rerender({});
  expect(mockAsked).toMatchObject({ useCouple: false, useDreams: false });
});

test('while your partner has a habit of yours to seal, it looks for the answer', async () => {
  world.habitOffers = [habitOfferRow()];
  const { rerender } = await run();
  expect(mockAsked).toMatchObject({ useHabits: 15_000, useHabitOffers: 15_000 });
  for (const other of [habitOfferRow({ from_user: SAM }), habitOfferRow({ status: 'accepted' })]) {
    world.habitOffers = [other];
    await rerender({});
    expect(mockAsked).toMatchObject({ useHabits: false, useHabitOffers: false });
  }
});

test('another tab reads again whatever is old by now', async () => {
  const client = new QueryClient();
  const refetch = jest.spyOn(client, 'refetchQueries');
  const { rerender } = await run(client);
  expect(refetch).not.toHaveBeenCalled();
  mockPath = '/dream';
  await rerender({});
  expect(refetch).toHaveBeenCalledWith({ type: 'active', stale: true });
});
