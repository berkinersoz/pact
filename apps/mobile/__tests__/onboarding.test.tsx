import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import Onboarding from '../app/onboarding/index';
import Invite from '../app/onboarding/invite';
import Join from '../app/onboarding/join';
import Settings from '../app/settings';
import { ApiFailure } from '../src/api';
import { copy } from '../src/copy';
import { PENDING_INVITE_KEY } from '../src/invite';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: mockBack }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('../src/supabase', () => ({
  supabase: {
    auth: { signOut: jest.fn(async () => ({ error: null })), signInWithPassword: jest.fn(async () => ({ data: {}, error: null })) },
    from: jest.fn(),
  },
}));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn() }));
let mockCouple: { data: unknown } = { data: null };
let mockMe: { data: unknown } = { data: { userId: 'u1', email: null, member: null } };
const mockUseCouple = jest.fn((_opts?: unknown) => mockCouple);
jest.mock('../src/queries', () => ({
  ...jest.requireActual('../src/queries'),
  useCouple: (o?: unknown) => mockUseCouple(o),
  useMe: () => mockMe,
}));

const { api } = jest.requireMock('../src/api') as { api: jest.Mock };
const { supabase } = jest.requireMock('../src/supabase');

const coupleData = (partner: object | null) => ({
  data: {
    couple: { id: 'c1', timezone: 'Europe/London', settle_weekday: 0, settle_time: '18:00:00' },
    members: [],
    partner,
  },
});

afterEach(flushQueryUpdates);

beforeEach(async () => {
  jest.clearAllMocks();
  api.mockReset();
  mockParams = {};
  mockCouple = { data: null };
  mockMe = { data: { userId: 'u1', email: null, member: null } };
  await AsyncStorage.clear();
});

const ui = (el: React.ReactElement) => render(<Providers>{el}</Providers>);

describe('onboarding', () => {
  test('create flow calls createCouple then shows the invite code', async () => {
    api.mockImplementation(async (action: string) => {
      if (action === 'createCouple') return { coupleId: 'c1' };
      if (action === 'createInvite') {
        return { code: 'ABCD2345', url: 'https://pact.app/i/ABCD2345', expiresAt: '2027-01-01T00:00:00.000Z' };
      }
      return {};
    });
    await ui(<Onboarding />);
    await fireEvent.changeText(screen.getByLabelText(copy.onboarding.nameLabel), '  Sam ');
    await fireEvent.press(screen.getByText(copy.onboarding.create));

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    await waitFor(() =>
      expect(api).toHaveBeenCalledWith('createCouple', {
        displayName: 'Sam',
        timezone: tz,
        schedule: { weekday: 0, time: '18:00' },
      }),
    );
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/onboarding/invite'));

    // The invite screen then shows the code.
    mockCouple = coupleData(null);
    await ui(<Invite />);
    expect(await screen.findByText('ABCD2345')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('createInvite', {});
    expect(screen.getByText(copy.invite.waiting)).toBeTruthy();
  });

  test('onboarding sends the chosen Friday 8:30 PM as { weekday: 5, time: "20:30" }', async () => {
    api.mockResolvedValue({ coupleId: 'c1' });
    await ui(<Onboarding />);
    expect(screen.getByText(copy.onboarding.settleQuestion)).toBeTruthy();
    expect(screen.getByText('6:00 PM')).toBeTruthy(); // default Sunday 6:00 PM
    await fireEvent.changeText(screen.getByLabelText(copy.onboarding.nameLabel), 'Sam');
    await fireEvent.press(screen.getByLabelText('Friday'));
    await fireEvent.press(screen.getByLabelText(copy.schedule.hour(8)));
    await fireEvent.press(screen.getByLabelText(copy.schedule.minute(30)));
    await fireEvent.press(screen.getByLabelText(copy.schedule.pm));
    expect(screen.getByText('8:30 PM')).toBeTruthy();
    await fireEvent.press(screen.getByText(copy.onboarding.create));
    await flushQueryUpdates();
    expect(api).toHaveBeenCalledWith('createCouple', expect.objectContaining({ schedule: { weekday: 5, time: '20:30' } }));
  });

  test('create is disabled without a name', async () => {
    await ui(<Onboarding />);
    await fireEvent.press(screen.getByText(copy.onboarding.create));
    expect(api).not.toHaveBeenCalled();
  });
});

describe('invite screen', () => {
  const invite = { code: 'ABCD2345', url: 'https://pact.app/i/ABCD2345', expiresAt: '2027-01-01T00:00:00.000Z' };

  test('polls the couple every 5 s and shares the invite URL', async () => {
    api.mockResolvedValue(invite);
    mockCouple = coupleData(null);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    await ui(<Invite />);
    expect(mockUseCouple).toHaveBeenCalledWith(expect.objectContaining({ refetchInterval: 5000 }));
    await fireEvent.press(await screen.findByText(copy.invite.share));
    expect(share).toHaveBeenCalledWith({ message: copy.invite.shareMessage(invite.url) });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('routes on once a partner appears', async () => {
    api.mockResolvedValue(invite);
    mockCouple = coupleData({ user_id: 'u2', display_name: 'Alex' });
    await ui(<Invite />);
    await flushQueryUpdates();
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});

describe('join', () => {
  async function submit(code: string) {
    mockParams = { code };
    await ui(<Join />);
    await fireEvent.changeText(screen.getByLabelText(copy.join.nameLabel), 'Alex');
    await fireEvent.press(screen.getByText(copy.join.submit));
  }

  test('join with an expired code shows "This invite has expired. Ask your partner for a new one."', async () => {
    api.mockRejectedValue(new ApiFailure('invite_expired', 'expired', 410));
    await submit('ABCD2345');
    expect(await screen.findByText('This invite has expired. Ask your partner for a new one.')).toBeTruthy();
    expect(api).toHaveBeenCalledWith('acceptInvite', { code: 'ABCD2345', displayName: 'Alex' });
  });

  test('own code shows "That\'s your own invite. Send it to your partner."', async () => {
    api.mockRejectedValue(new ApiFailure('own_invite', 'own', 409));
    await submit('ABCD2345');
    expect(await screen.findByText("That's your own invite. Send it to your partner.")).toBeTruthy();
  });

  test.each([
    ['not_found', "We couldn't find that code. Check it and try again."],
    ['invite_used', copy.errors.invite_used],
    ['couple_full', copy.errors.couple_full],
    ['network', copy.errors.network],
  ] as const)('%s shows its own message', async (code, text) => {
    api.mockRejectedValue(new ApiFailure(code, 'x'));
    await submit('ABCD2345');
    expect(await screen.findByText(text)).toBeTruthy();
  });

  test('success clears the pending invite and routes on', async () => {
    await AsyncStorage.setItem(PENDING_INVITE_KEY, 'ABCD2345');
    api.mockResolvedValue({ coupleId: 'c2' });
    await submit('abcd 2345');
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    expect(api).toHaveBeenCalledWith('acceptInvite', { code: 'ABCD2345', displayName: 'Alex' });
    expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBeNull();
    // The mutation settles after the redirect: wait for it so no update lands outside act().
    await waitFor(() => expect(screen.queryByText(copy.join.joining)).toBeNull());
  });

  test('a code that can never work is forgotten so the guard stops sending the user here', async () => {
    await AsyncStorage.setItem(PENDING_INVITE_KEY, 'ABCD2345');
    api.mockRejectedValue(new ApiFailure('invite_expired', 'x', 410));
    await submit('ABCD2345');
    await screen.findByText(copy.errors.invite_expired);
    await waitFor(async () => expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBeNull());
  });
});

describe('settings', () => {
  beforeEach(() => {
    mockCouple = coupleData({ user_id: 'u2' });
  });

  test('settings change calls setSettleSchedule and shows "Changes start from your next pact."', async () => {
    api.mockResolvedValue({ schedule: { weekday: 5, time: '20:30' } });
    await ui(<Settings />);
    expect(screen.getByText('Changes start from your next pact.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Friday'));
    await fireEvent.press(screen.getByLabelText(copy.schedule.hour(8)));
    await fireEvent.press(screen.getByLabelText(copy.schedule.minute(30)));
    await fireEvent.press(screen.getByLabelText(copy.schedule.pm));
    await fireEvent.press(screen.getByText(copy.settings.save));
    await waitFor(() => expect(api).toHaveBeenCalledWith('setSettleSchedule', { weekday: 5, time: '20:30' }));
    expect(await screen.findByText(copy.settings.saved)).toBeTruthy();
    expect(screen.getByText('Changes start from your next pact.')).toBeTruthy();
  });

  test('Delete account asks for confirmation, then calls deleteAccount and signs out', async () => {
    api.mockResolvedValue({});
    await ui(<Settings />);
    await fireEvent.press(screen.getByText(copy.settings.deleteAccount));
    expect(api).not.toHaveBeenCalled();
    expect(screen.getByText(copy.settings.deleteConfirmBody)).toBeTruthy();

    await fireEvent.press(screen.getByText(copy.settings.deleteConfirm));
    await flushQueryUpdates();
    expect(api).toHaveBeenCalledWith('deleteAccount', {});
    expect(supabase.auth.signOut).toHaveBeenCalled();
    expect(mockReplace).toHaveBeenCalledWith('/sign-in');
  });

  describe('demo mode', () => {
    afterEach(() => {
      delete process.env.EXPO_PUBLIC_DEMO;
      mockMe = { data: { userId: 'u1', email: null, member: null } };
    });

    test('flag off: no switch button, even for a demo user', async () => {
      mockMe = { data: { userId: 'u1', email: 'alex@demo.pact', member: null } };
      await ui(<Settings />);
      expect(screen.queryByText(/Demo/)).toBeNull();
    });

    test('flag on, signed in as Alex: "Demo: switch to Sam" signs out and signs in as Sam', async () => {
      process.env.EXPO_PUBLIC_DEMO = '1';
      mockMe = { data: { userId: 'u1', email: 'alex@demo.pact', member: null } };
      await ui(<Settings />);
      await fireEvent.press(screen.getByText('Demo: switch to Sam'));
      await waitFor(() =>
        expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'sam@demo.pact', password: 'pact-demo-1' }),
      );
      expect(supabase.auth.signOut).toHaveBeenCalled();
      await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    });

    test('flag on but __DEV__ false (release build): no switch button', async () => {
      process.env.EXPO_PUBLIC_DEMO = '1';
      mockMe = { data: { userId: 'u1', email: 'alex@demo.pact', member: null } };
      const g = globalThis as { __DEV__?: boolean };
      const prev = g.__DEV__;
      g.__DEV__ = false;
      try {
        await ui(<Settings />);
        expect(screen.queryByText(/Demo/)).toBeNull();
      } finally {
        g.__DEV__ = prev;
      }
    });

    test('flag on but not a demo user: no switch button', async () => {
      process.env.EXPO_PUBLIC_DEMO = '1';
      mockMe = { data: { userId: 'u1', email: 'someone@example.com', member: null } };
      await ui(<Settings />);
      expect(screen.queryByText(/Demo/)).toBeNull();
    });
  });

  test('cancelling the confirmation deletes nothing', async () => {
    await ui(<Settings />);
    await fireEvent.press(screen.getByText(copy.settings.deleteAccount));
    await fireEvent.press(screen.getByText(copy.settings.deleteCancel));
    expect(api).not.toHaveBeenCalled();
    expect(screen.queryByText(copy.settings.deleteConfirmBody)).toBeNull();
  });

  test('a failed delete shows the error and does not sign out', async () => {
    api.mockRejectedValue(new ApiFailure('network', 'x'));
    await ui(<Settings />);
    await fireEvent.press(screen.getByText(copy.settings.deleteAccount));
    await fireEvent.press(screen.getByText(copy.settings.deleteConfirm));
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
  });

  test('back button goes back', async () => {
    await ui(<Settings />);
    await fireEvent.press(screen.getByText(copy.settings.back));
    expect(mockBack).toHaveBeenCalled();
  });
});
