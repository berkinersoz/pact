import { render, screen } from '@testing-library/react-native';
import DevLayout from '../app/dev/_layout';

jest.mock('expo-router', () => {
  const { Text } = jest.requireActual('react-native');
  const Stack = ({ children }: { children: React.ReactNode }) => <><Text>dev screens</Text>{children}</>;
  Stack.Screen = () => null;
  return { Stack, Redirect: ({ href }: { href: string }) => <Text>{`to ${href}`}</Text> };
});

const real = __DEV__;
afterEach(() => { (globalThis as { __DEV__?: boolean }).__DEV__ = real; });

test('the gallery opens in development only', async () => {
  await render(<DevLayout />);
  expect(screen.getByText('dev screens')).toBeTruthy();
  (globalThis as { __DEV__?: boolean }).__DEV__ = false;
  await screen.rerender(<DevLayout key="release" />);
  expect(screen.getByText('to /')).toBeTruthy();
});
