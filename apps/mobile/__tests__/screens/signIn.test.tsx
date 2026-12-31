import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { copy } from '../../src/copy';
import { SignIn } from '../../src/screens/signIn';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../../src/supabase', () => ({
  supabase: {
    auth: {
      signInWithOtp: jest.fn(async () => ({ data: {}, error: null })),
      verifyOtp: jest.fn(async () => ({ data: { session: {} }, error: null })),
      signInWithPassword: jest.fn(async () => ({ data: { session: {} }, error: null })),
    },
  },
}));
const { supabase } = jest.requireMock('../../src/supabase');
const t = copy.signIn;

beforeEach(() => jest.clearAllMocks());
afterEach(() => {
  jest.useRealTimers();
  delete process.env.EXPO_PUBLIC_DEMO;
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
async function toCode(email = 'sam@example.com') {
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText(t.emailLabel), email);
  await fireEvent.press(button(t.send));
  return screen.findByLabelText(t.codeLabel);
}
const type = async (code: string) => fireEvent.changeText(screen.getByLabelText(t.codeLabel), code);

test('Send waits for something that looks like an address', async () => {
  await render(<SignIn />);
  expect(button(t.send)).toBeDisabled();
  for (const wrong of ['sam', 'sam@example', 'sam @example.com']) {
    await fireEvent.changeText(screen.getByLabelText(t.emailLabel), wrong);
    expect(button(t.send)).toBeDisabled();
  }
  await fireEvent.changeText(screen.getByLabelText(t.emailLabel), 'sam@example.com');
  expect(button(t.send)).toBeEnabled();
});

test('the address is tidied before the code is sent', async () => {
  await toCode('  Sam@Example.com ');
  expect(supabase.auth.signInWithOtp).toHaveBeenCalledWith({ email: 'sam@example.com', options: { shouldCreateUser: true } });
  expect(screen.getByText(t.sentTo('sam@example.com'))).toBeTruthy();
});

test('six numbers sign in without another tap, once', async () => {
  await toCode();
  await type('12345');
  expect(supabase.auth.verifyOtp).not.toHaveBeenCalled();
  await type('123456');
  await waitFor(() => expect(supabase.auth.verifyOtp).toHaveBeenCalledWith({ email: 'sam@example.com', token: '123456', type: 'email' }));
  expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(1);
});

test('a pasted code with a space fills every box', async () => {
  const field = await toCode();
  expect(field.props.maxLength ?? 99).toBeGreaterThan(6);
  await type('123 456');
  await waitFor(() => expect(supabase.auth.verifyOtp).toHaveBeenCalledWith(expect.objectContaining({ token: '123456' })));
  expect(screen.getAllByTestId('code-box', { includeHiddenElements: true }).map((b) => b)).toHaveLength(6);
  for (const n of '123456') expect(screen.getByText(n, { includeHiddenElements: true })).toBeTruthy();
});

test('a wrong code stays in the boxes, says so, and can be tried again', async () => {
  supabase.auth.verifyOtp.mockResolvedValueOnce({ data: {}, error: { message: 'Token has expired or is invalid' } });
  await toCode();
  await type('000000');
  expect(await screen.findByText(t.codeError)).toBeTruthy();
  expect(screen.getByLabelText(t.codeLabel).props.value).toBe('000000');
  await fireEvent.press(button(t.go));
  await waitFor(() => expect(supabase.auth.verifyOtp).toHaveBeenCalledTimes(2));
});

test('the six boxes are one field, filled in from the message', async () => {
  const field = await toCode();
  expect(field.props.autoComplete).toBe('one-time-code');
  expect(field.props.inputMode ?? field.props.keyboardType).toMatch(/num/);
  expect(screen.queryAllByTestId('code-box')).toHaveLength(0); // drawn, but hidden from screen readers
});

test('a new code can be sent after 30 seconds', async () => {
  jest.useFakeTimers();
  await toCode();
  expect(button(t.againIn(30))).toBeDisabled();
  await act(async () => jest.advanceTimersByTime(12_000));
  expect(button(t.againIn(18))).toBeDisabled();
  await act(async () => jest.advanceTimersByTime(18_000));
  await fireEvent.press(button(t.again));
  expect(supabase.auth.signInWithOtp).toHaveBeenCalledTimes(2);
  expect(button(t.againIn(30))).toBeDisabled();
});

test('a failed send says so and keeps the address', async () => {
  supabase.auth.signInWithOtp.mockResolvedValueOnce({ data: {}, error: { message: 'rate limited' } });
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText(t.emailLabel), 'sam@example.com');
  await fireEvent.press(button(t.send));
  expect(await screen.findByText(t.sendError)).toBeTruthy();
  expect(screen.getByLabelText(t.emailLabel).props.value).toBe('sam@example.com');
});

test('without a connection it says the same instead of hanging', async () => {
  supabase.auth.signInWithOtp.mockRejectedValueOnce(new Error('offline'));
  await render(<SignIn />);
  await fireEvent.changeText(screen.getByLabelText(t.emailLabel), 'sam@example.com');
  await fireEvent.press(button(t.send));
  expect(await screen.findByText(t.sendError)).toBeTruthy();
  expect(button(t.send)).toBeEnabled();
});

test('back returns to the address', async () => {
  await toCode();
  await fireEvent.press(button(copy.nav.back));
  expect(screen.getByLabelText(t.emailLabel).props.value).toBe('sam@example.com');
});

describe('demo mode', () => {
  test('off: no demo buttons', async () => {
    await render(<SignIn />);
    expect(screen.queryByText(/Demo/)).toBeNull();
  });

  test('on in a release build: no demo buttons', async () => {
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

  test('on: the buttons sign in as the demo couple, and say what to do when that fails', async () => {
    process.env.EXPO_PUBLIC_DEMO = '1';
    await render(<SignIn />);
    await fireEvent.press(button(copy.demo.signInAs('Alex')));
    await waitFor(() => expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'alex@demo.pact', password: 'pact-demo-1' }));
    supabase.auth.signInWithPassword.mockResolvedValueOnce({ data: {}, error: { message: 'Invalid login credentials' } });
    await fireEvent.press(button(copy.demo.signInAs('Sam')));
    expect(await screen.findByText(copy.demo.error)).toBeTruthy();
  });
});
