import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Favours from '../app/favours';
import { ApiFailure } from '../src/api';
import { copy } from '../src/copy';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack, replace: jest.fn(), push: jest.fn() }) }));
jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn(async () => ({})) }));

let mockItems: unknown[] = [];
jest.mock('../src/queries', () => ({
  ...jest.requireActual('../src/queries'),
  useMe: () => ({ data: { userId: 'u1', email: null, member: null } }),
  useCouple: () => ({
    data: {
      couple: { id: 'c1', timezone: 'Europe/London', settle_weekday: 0, settle_time: '18:00:00' },
      members: [],
      partner: { user_id: 'u2', display_name: 'Alex' },
    },
  }),
  useFavours: () => ({ data: mockItems, isError: false, refetch: jest.fn() }),
}));
const { api } = jest.requireMock('../src/api') as { api: jest.Mock };

const item = (id: string, title: string, approved_by: string[], removed_by: string | null = null) => ({
  id, couple_id: 'c1', title, is_preset: true, created_by: null, approved_by, removed_by, created_at: '',
});

afterEach(flushQueryUpdates);

beforeEach(() => {
  jest.clearAllMocks();
  mockItems = [
    item('f1', 'Give a back rub', ['u1', 'u2']),
    item('f2', 'Cook dinner', ['u2']),
    item('f3', 'Do the dishes', [], 'u2'),
  ];
});

const ui = () => render(<Providers><Favours /></Providers>);

test('favours show "You ✓ / Partner ✓" approval state and removed favours are hidden', async () => {
  await ui();
  expect(screen.getByText('Give a back rub')).toBeTruthy();
  expect(screen.getByText('You ✓ · Partner ✓')).toBeTruthy();
  expect(screen.getByText('You – · Partner ✓')).toBeTruthy();
  expect(screen.queryByText('Do the dishes')).toBeNull();
});

test('approving calls approveFavour; a favour you already approved has no approve button', async () => {
  await ui();
  expect(screen.queryByLabelText(copy.favours.approveLabel('Give a back rub'))).toBeNull();
  await fireEvent.press(screen.getByLabelText(copy.favours.approveLabel('Cook dinner')));
  await flushQueryUpdates();
  expect(api).toHaveBeenCalledWith('approveFavour', { favourId: 'f2' });
});

test('removing asks for confirmation, then calls removeFavour', async () => {
  await ui();
  await fireEvent.press(screen.getByLabelText(copy.favours.removeLabel('Give a back rub')));
  expect(screen.getByText(copy.favours.removeConfirmTitle('Give a back rub'))).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText(copy.favours.removeConfirm));
  await waitFor(() => expect(api).toHaveBeenCalledWith('removeFavour', { favourId: 'f1' }));
});

test('cancelling the confirmation does nothing', async () => {
  await ui();
  await fireEvent.press(screen.getByLabelText(copy.favours.removeLabel('Give a back rub')));
  await fireEvent.press(screen.getByText(copy.favours.removeCancel));
  expect(api).not.toHaveBeenCalled();
  expect(screen.queryByText(copy.favours.removeConfirm)).toBeNull();
});

test('anyone can add their own favour', async () => {
  await ui();
  await fireEvent.changeText(screen.getByLabelText(copy.favours.ownLabel), '  Plan the date  ');
  await fireEvent.press(screen.getByText(copy.favours.add));
  await waitFor(() => expect(api).toHaveBeenCalledWith('proposeFavour', { title: 'Plan the date' }));
});

test('a server error is shown', async () => {
  api.mockRejectedValueOnce(new ApiFailure('not_found', 'x', 404));
  await ui();
  await fireEvent.press(screen.getByLabelText(copy.favours.approveLabel('Cook dinner')));
  expect(await screen.findByText(copy.errors.not_found)).toBeTruthy();
});
