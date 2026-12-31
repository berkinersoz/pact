import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { useCheckIn } from '../../src/useCheckIn';
import { HabitDone } from '../../src/screens/habitDone';
import { checkinRow, habitRow, habitWeekRow } from '../../test-rows';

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

let mockCovered: () => void;
jest.mock('../../src/ui/Wipe', () => ({ Wipe: ({ onCovered }: { onCovered: () => void }) => { mockCovered = onCovered; return null; } }));
const open = async () => {
  await render(<Providers><HabitDone id="h1" date="2026-12-31" from={{ x: 1, y: 2, size: 286 }} /></Providers>);
  expect(screen.queryByText(copy.habitDone.back)).toBeNull();
  await act(async () => mockCovered());
};
const days = (...d: number[]) => { world.weeks.checkins = d.map((n) => checkinRow(`2026-12-${n}`)); };

test('counts this check-in, and says who sees it', async () => {
  days(28, 31);
  await open();
  expect(screen.getByLabelText('2 of 3 this week')).toBeTruthy();
  expect(screen.getByText('One more to go')).toBeTruthy();
  expect(screen.getByText('2 of 3 this week. Sam can see it too.')).toBeTruthy();
  expect(screen.getAllByTestId('day-done', { includeHiddenElements: true })).toHaveLength(2);
  expect(screen.getByLabelText('Done on Monday, Thursday')).toBeTruthy();
  await press(copy.habitDone.details);
  expect(mockRouter.replace).toHaveBeenCalledWith('/habit/h1');
  await press(copy.habitDone.back);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('also when the week was read again without it', async () => {
  days(28);
  await open();
  expect(screen.getByText('2 of 3 this week. Sam can see it too.')).toBeTruthy();
  expect(screen.getByLabelText('Done on Monday, Thursday')).toBeTruthy();
});
test('alone nobody else sees it', async () => {
  world.partner = null; world.habits = [habitRow({ sealed: false })];
  days(28, 29, 31);
  await open();
  expect(screen.getByText('3 of 3 this week.')).toBeTruthy();
  expect(screen.getByText('Your week is kept')).toBeTruthy();
});
test('one more than promised', async () => {
  days(28, 29, 30, 31);
  await open();
  expect(screen.getByText('3 of 3 this week. One more than you promised. Sam can see it too.')).toBeTruthy();
});
test('it closes when the save fails', async () => {
  days(31);
  const Asker = () => { const c = useCheckIn(); asker = c; return null; };
  let asker!: ReturnType<typeof useCheckIn>;
  await render(<Providers><Asker /><HabitDone id="h1" date="2026-12-31" from={{ x: 1, y: 2, size: 286 }} /></Providers>);
  api.mockRejectedValue(new ApiFailure('network', ''));
  await act(async () => asker.done({ id: 'h1' }, '2026-12-31'));
  await flushQueryUpdates();
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  await act(async () => asker.dismiss());
});
