import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Forfeits from '../app/forfeits';
import { ApiFailure } from '../src/api';
import { copy } from '../src/copy';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, replace: jest.fn(), push: jest.fn() }) }));
jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn(async () => ({})) }));

let mockPremium = false;
let mockItems: unknown[] = [];
jest.mock('../src/queries', () => ({
  ...jest.requireActual('../src/queries'),
  useMe: () => ({ data: { userId: 'u1', email: null, member: null } }),
  useCouple: () => ({
    data: {
      couple: { id: 'c1', timezone: 'Europe/London', settle_weekday: 0, settle_time: '18:00:00', is_premium: mockPremium },
      members: [],
      partner: { user_id: 'u2', display_name: 'Alex' },
    },
  }),
  useForfeitItems: () => ({ data: mockItems, isError: false, refetch: jest.fn() }),
}));
const { api } = jest.requireMock('../src/api') as { api: jest.Mock };

const item = (id: string, title: string, approved_by: string[], vetoed_by: string | null = null) => ({
  id, couple_id: 'c1', title, is_preset: true, created_by: null, approved_by, vetoed_by, created_at: '',
});

afterEach(flushQueryUpdates);

beforeEach(() => {
  jest.clearAllMocks();
  mockPremium = false;
  mockItems = [
    item('f1', 'Give a back rub', ['u1', 'u2']),
    item('f2', 'Cook dinner', ['u2']),
    item('f3', 'Do the dishes', [], 'u2'),
  ];
});

const ui = () => render(<Providers><Forfeits /></Providers>);

test('items show "You ✓ / Partner ✓" approval state and vetoed items are hidden', async () => {
  await ui();
  expect(screen.getByText('Give a back rub')).toBeTruthy();
  expect(screen.getByText('You ✓ · Partner ✓')).toBeTruthy();
  expect(screen.getByText('You – · Partner ✓')).toBeTruthy();
  expect(screen.queryByText('Do the dishes')).toBeNull();
});

test('approving calls approveForfeit; an item you already approved has no approve button', async () => {
  await ui();
  expect(screen.queryByLabelText(copy.forfeits.approveLabel('Give a back rub'))).toBeNull();
  await fireEvent.press(screen.getByLabelText(copy.forfeits.approveLabel('Cook dinner')));
  await flushQueryUpdates();
  expect(api).toHaveBeenCalledWith('approveForfeit', { itemId: 'f2' });
});

test('veto asks for confirmation, then calls vetoForfeit', async () => {
  await ui();
  await fireEvent.press(screen.getByLabelText(copy.forfeits.vetoLabel('Give a back rub')));
  expect(screen.getByText(copy.forfeits.vetoConfirmTitle('Give a back rub'))).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(copy.forfeits.vetoConfirm));
  await waitFor(() => expect(api).toHaveBeenCalledWith('vetoForfeit', { itemId: 'f1' }));
});

test('cancelling the veto confirmation does nothing', async () => {
  await ui();
  await fireEvent.press(screen.getByLabelText(copy.forfeits.vetoLabel('Give a back rub')));
  await fireEvent.press(screen.getByText(copy.forfeits.vetoCancel));
  expect(api).not.toHaveBeenCalled();
  expect(screen.queryByText(copy.forfeits.vetoConfirm)).toBeNull();
});

test('free tier shows "Add your own" locked with "Premium"', async () => {
  await ui();
  expect(screen.getByText(copy.forfeits.addOwn)).toBeTruthy();
  expect(screen.getByText(copy.forfeits.premium)).toBeTruthy();
  expect(screen.queryByLabelText(copy.forfeits.ownLabel)).toBeNull();
  await fireEvent.press(screen.getByText(copy.forfeits.addOwn));
  expect(api).not.toHaveBeenCalled();
});

test('premium can propose its own forfeit', async () => {
  mockPremium = true;
  await ui();
  expect(screen.queryByText(copy.forfeits.premium)).toBeNull();
  await fireEvent.changeText(screen.getByLabelText(copy.forfeits.ownLabel), '  Plan the date  ');
  await fireEvent.press(screen.getByText(copy.forfeits.add));
  await waitFor(() => expect(api).toHaveBeenCalledWith('proposeForfeit', { title: 'Plan the date' }));
});

test('a server error is shown', async () => {
  api.mockRejectedValueOnce(new ApiFailure('not_found', 'x', 404));
  await ui();
  await fireEvent.press(screen.getByLabelText(copy.forfeits.approveLabel('Cook dinner')));
  expect(await screen.findByText(copy.errors.not_found)).toBeTruthy();
});
