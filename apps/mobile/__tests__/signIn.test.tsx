import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SignIn from '../app/sign-in';
import { copy } from '../src/copy';

jest.mock('../src/supabase', () => ({
  supabase: {
    auth: {
      signInWithOtp: jest.fn(async () => ({ data: {}, error: null })),
      verifyOtp: jest.fn(async () => ({ data: { session: {} }, error: null })),
    },
  },
}));

const { supabase } = jest.requireMock('../src/supabase');

beforeEach(() => jest.clearAllMocks());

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
