import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SignIn from '../app/sign-in';
import { copy } from '../src/copy';

jest.mock('../src/supabase', () => ({
  supabase: {
    auth: {
      signInWithOtp: jest.fn(async () => ({ data: {}, error: null })),
      verifyOtp: jest.fn(async () => ({ data: { session: {} }, error: null })),
      signInWithPassword: jest.fn(async () => ({ data: { session: {} }, error: null })),
    },
  },
}));

const { supabase } = jest.requireMock('../src/supabase');

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  delete process.env.EXPO_PUBLIC_DEMO;
});

test('Send code calls signInWithOtp with the email, then shows the 6-digit code field', async () => {
  await render(<SignIn />);
  expect(screen.queryByLabelText(copy.signIn.codeLabel)).toBeNull();

  await fireEvent.changeText(screen.getByLabelText(copy.signIn.emailLabel), '  sam@example.com ');
  await fireEvent.press(screen.getByText('Send code'));

  await waitFor(() =>
    expect(supabase.auth.signInWithOtp).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'sam@example.com' }),
    ),
  );
  const code = await screen.findByLabelText(copy.signIn.codeLabel);
  expect(code.props.maxLength).toBe(6);
});

test('entering the code verifies it as an email OTP', async () => {
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText(copy.signIn.emailLabel), 'sam@example.com');
  await fireEvent.press(screen.getByText(copy.signIn.sendCode));
  await fireEvent.changeText(await screen.findByLabelText(copy.signIn.codeLabel), '123456');
  await fireEvent.press(screen.getByText(copy.signIn.verify));

  await waitFor(() =>
    expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({ email: 'sam@example.com', token: '123456', type: 'email' }),
  );
});

test('a failed send shows an error and stays on the email step', async () => {
  supabase.auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: { message: 'rate limited' } });
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText(copy.signIn.emailLabel), 'sam@example.com');
  await fireEvent.press(screen.getByText(copy.signIn.sendCode));

  expect(await screen.findByText(copy.signIn.sendError)).toBeTruthy();
  expect(screen.queryByLabelText(copy.signIn.codeLabel)).toBeNull();
});

test('a wrong code shows an error', async () => {
  supabase.auth.verifyOtp.mockResolvedValueOnce({ data: {}, error: { message: 'Token has expired or is invalid' } });
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText(copy.signIn.emailLabel), 'sam@example.com');
  await fireEvent.press(screen.getByText(copy.signIn.sendCode));
  await fireEvent.changeText(await screen.findByLabelText(copy.signIn.codeLabel), '000000');
  await fireEvent.press(screen.getByText(copy.signIn.verify));

  expect(await screen.findByText(copy.signIn.codeError)).toBeTruthy();
});

describe('demo mode', () => {
  test('flag off: no demo buttons render', async () => {
    await render(<SignIn />);
    expect(screen.queryByText(copy.demo.signInAs('Alex'))).toBeNull();
    expect(screen.queryByText(copy.demo.signInAs('Sam'))).toBeNull();
    expect(screen.queryByText(/Demo/)).toBeNull();
  });

  test('flag on but __DEV__ false (release build): no demo buttons render', async () => {
    process.env.EXPO_PUBLIC_DEMO = '1';
    const g = globalThis as { __DEV__?: boolean };
    const prev = g.__DEV__;
    g.__DEV__ = false;
    try {
      await render(<SignIn />);
      expect(screen.queryByText(/Demo/)).toBeNull();
    } finally {
      g.__DEV__ = prev;
    }
  });

  test('flag on: the buttons sign in with the demo credentials', async () => {
    process.env.EXPO_PUBLIC_DEMO = '1';
    await render(<SignIn />);
    await fireEvent.press(screen.getByText('Demo: sign in as Alex'));
    await waitFor(() =>
      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'alex@demo.pact', password: 'pact-demo-1' }),
    );
    await fireEvent.press(screen.getByText('Demo: sign in as Sam'));
    await waitFor(() =>
      expect(supabase.auth.signInWithPassword).toHaveBeenLastCalledWith({ email: 'sam@demo.pact', password: 'pact-demo-1' }),
    );
  });

  test('flag on: a failed demo sign-in shows the seed hint', async () => {
    process.env.EXPO_PUBLIC_DEMO = '1';
    supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: { message: 'Invalid login credentials' } });
    await render(<SignIn />);
    await fireEvent.press(screen.getByText('Demo: sign in as Alex'));
    expect(await screen.findByText(copy.demo.error)).toBeTruthy();
  });
});
