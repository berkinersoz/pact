import { fireEvent, render, screen } from '@testing-library/react-native';
import Today from '../app/(tabs)/today';
import { copy } from '../src/copy';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => mockPush.mockClear());

test('Today is a placeholder that leads to the favour menu and settings', async () => {
  await render(<Today />);
  expect(screen.getByText('Your habits will live here soon.')).toBeTruthy();
  await fireEvent.press(screen.getByText(copy.today.favours));
  expect(mockPush).toHaveBeenLastCalledWith('/forfeits');
  await fireEvent.press(screen.getByText(copy.today.settings));
  expect(mockPush).toHaveBeenLastCalledWith('/settings');
});
