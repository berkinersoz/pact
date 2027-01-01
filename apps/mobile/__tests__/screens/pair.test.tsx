import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Share } from 'react-native';
import { ApiFailure, type ErrorCode } from '../../src/api';
import { copy } from '../../src/copy';
import { PENDING_INVITE_KEY } from '../../src/invite';
import { readPairedSeen } from '../../src/pairedSeen';
import { AboutYou } from '../../src/screens/pair/AboutYou';
import { Invite } from '../../src/screens/pair/Invite';
import { Join } from '../../src/screens/pair/Join';
import { Paired } from '../../src/screens/pair/Paired';
import { habitRow } from '../../test-rows';
import { flushQueryUpdates, Providers } from '../../test-utils';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { replace: jest.fn(), back: jest.fn(), push: jest.fn(), dismissTo: jest.fn(), canGoBack: jest.fn(() => false) };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: { auth: { signOut: jest.fn(async () => ({ error: null })) }, from: jest.fn() } }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
let mockCouple: unknown;
let mockMe: unknown;
let mockHabits: unknown[];
const mockUseCouple = jest.fn((_: unknown) => ({ data: mockCouple }));
jest.mock('../../src/queries', () => ({
  ...jest.requireActual('../../src/queries'),
  useCouple: (o: unknown) => mockUseCouple(o),
  useMe: () => ({ data: mockMe }),
  useHabits: () => ({ data: mockHabits }),
  useHabitOffers: () => ({ data: [] }),
}));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };
const { supabase } = jest.requireMock('../../src/supabase');

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const ui = (el: React.ReactElement) => render(<Providers>{el}</Providers>);
const couple = (partner: object | null) => ({ couple: { id: 'c1', timezone: 'Europe/London', settle_weekday: 0, settle_time: '18:00:00' }, members: [], partner });

beforeEach(async () => {
  jest.clearAllMocks();
  api.mockReset();
  mockRouter.canGoBack.mockReturnValue(false);
  mockCouple = couple(null);
  mockHabits = [];
  mockMe = { userId: 'u1', email: null, member: null };
  await AsyncStorage.clear();
});
afterEach(flushQueryUpdates);

describe('about you', () => {
  const t = copy.aboutYou;

  test('the name, the day and a quarter-hour time go with the phone’s time zone', async () => {
    api.mockResolvedValue({ coupleId: 'c1' });
    await ui(<AboutYou />);
    expect(button(t.go)).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText(t.nameLabel), '  Alex ');
    await fireEvent.press(button('Friday'));
    const picked = new Date();
    picked.setHours(20, 37, 0, 0);
    await fireEvent(screen.root!.queryAll((n) => 'selection' in n.props)[0]!, 'dateChange', { nativeEvent: { date: picked } });
    await fireEvent.press(button(t.go));
    await waitFor(() => expect(api).toHaveBeenCalledWith('createCouple', {
      displayName: 'Alex', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, schedule: { weekday: 5, time: '20:30' },
    }));
  });

  test('a name has 30 letters at most', async () => {
    await ui(<AboutYou />);
    expect(screen.getByLabelText(t.nameLabel).props.maxLength).toBe(30);
  });

  test('what was typed stays when it fails', async () => {
    api.mockRejectedValue(new ApiFailure('network', 'x'));
    await ui(<AboutYou />);
    await fireEvent.changeText(screen.getByLabelText(t.nameLabel), 'Alex');
    await fireEvent.press(button(t.go));
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(screen.getByLabelText(t.nameLabel).props.value).toBe('Alex');
    expect(button(t.go)).toBeEnabled();
  });

  test('back signs out, for someone who used the wrong address', async () => {
    await ui(<AboutYou />);
    await fireEvent.press(button(copy.nav.back));
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});

describe('invite', () => {
  const t = copy.invite;
  const inDays = (n: number) => new Date(Date.now() + n * 86_400_000 - 5000).toISOString();
  const invite = { code: 'KQ7M4RTP', url: 'https://pact.app/i/KQ7M4RTP', expiresAt: inDays(7) };

  test('the code is easy to read out, and says how long it works', async () => {
    api.mockResolvedValue(invite);
    await ui(<Invite />);
    expect(await screen.findByText('KQ7M 4RTP')).toBeTruthy();
    expect(screen.getByLabelText('Invite code K Q 7 M 4 R T P')).toBeTruthy();
    expect(screen.getByText('Works once, for the next 7 days')).toBeTruthy();
  });

  test('an older code says how long is left', async () => {
    api.mockResolvedValue({ ...invite, expiresAt: inDays(1) });
    await ui(<Invite />);
    expect(await screen.findByText('Works once, until tomorrow')).toBeTruthy();
  });

  test('sharing sends the link', async () => {
    api.mockResolvedValue(invite);
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    await ui(<Invite />);
    await screen.findByText('KQ7M 4RTP');
    await fireEvent.press(button(t.share));
    expect(share).toHaveBeenCalledWith({ message: t.shareMessage(invite.url) });
  });

  test('it looks for the partner every 5 seconds', async () => {
    api.mockResolvedValue(invite);
    await ui(<Invite />);
    expect(mockUseCouple).toHaveBeenCalledWith({ refetchInterval: 5000 });
  });

  test('starting alone opens Today', async () => {
    api.mockResolvedValue(invite);
    await ui(<Invite />);
    await fireEvent.press(button(t.alone));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(tabs)/today');
  });

  test('opened from the tabs it has a way back instead', async () => {
    mockRouter.canGoBack.mockReturnValue(true);
    api.mockResolvedValue(invite);
    await ui(<Invite />);
    expect(screen.queryByRole('button', { name: t.alone })).toBeNull();
    await fireEvent.press(button(copy.nav.back));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  test('no code yet: sharing waits, and a failure can be tried again', async () => {
    api.mockRejectedValueOnce(new ApiFailure('network', 'x'));
    await ui(<Invite />);
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(button(t.share)).toBeDisabled();
    api.mockResolvedValue(invite);
    await fireEvent.press(button(copy.errors.retry));
    expect(await screen.findByText('KQ7M 4RTP')).toBeTruthy();
  });
});

describe('join', () => {
  const t = copy.join;
  async function submit(code: string, name: string | null = 'Sam') {
    await ui(<Join code={code} />);
    if (name) await fireEvent.changeText(screen.getByLabelText(t.nameLabel), name);
    await fireEvent.press(button(t.go));
  }

  test('the code is shown in two halves and sent without the space', async () => {
    api.mockResolvedValue({ coupleId: 'c2' });
    await submit('kq7m4rtp');
    expect(screen.getByLabelText(t.codeLabel).props.value).toBe('KQ7M 4RTP');
    await waitFor(() => expect(api).toHaveBeenCalledWith('acceptInvite', { code: 'KQ7M4RTP', displayName: 'Sam' }));
  });

  test('half a code can’t be sent', async () => {
    await ui(<Join />);
    await fireEvent.changeText(screen.getByLabelText(t.nameLabel), 'Sam');
    await fireEvent.changeText(screen.getByLabelText(t.codeLabel), 'kq7m 4r');
    expect(button(t.go)).toBeDisabled();
  });

  test('someone who already has a name isn’t asked again', async () => {
    mockMe = { userId: 'u1', email: null, member: { display_name: 'Alex' } };
    api.mockResolvedValue({ coupleId: 'c2' });
    await submit('KQ7M4RTP', null);
    expect(screen.queryByLabelText(t.nameLabel)).toBeNull();
    await waitFor(() => expect(api).toHaveBeenCalledWith('acceptInvite', { code: 'KQ7M4RTP', displayName: 'Alex' }));
  });

  test.each<[ErrorCode, string]>([
    ['invite_expired', 'This invite has expired. Ask your partner for a new one.'],
    ['invite_used', 'That invite has already been used. Ask your partner for a new one.'],
    ['own_invite', "That's your own invite. Send it to your partner."],
    ['couple_full', 'That couple already has two members.'],
    ['not_found', "We couldn't find that code. Check it and try again."],
  ])('%s has its own sentence, keeps the code and forgets the saved invite', async (error, sentence) => {
    await AsyncStorage.setItem(PENDING_INVITE_KEY, 'KQ7M4RTP');
    api.mockRejectedValue(new ApiFailure(error, 'x'));
    await submit('KQ7M4RTP');
    expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
    expect(screen.getByLabelText(t.codeLabel).props.value).toBe('KQ7M 4RTP');
    await waitFor(async () => expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBeNull());
  });

  test('without a connection the saved invite is kept', async () => {
    await AsyncStorage.setItem(PENDING_INVITE_KEY, 'KQ7M4RTP');
    api.mockRejectedValue(new ApiFailure('network', 'x'));
    await submit('KQ7M4RTP');
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBe('KQ7M4RTP');
  });

  test('joining forgets the invite; going back does too', async () => {
    await AsyncStorage.setItem(PENDING_INVITE_KEY, 'KQ7M4RTP');
    api.mockResolvedValue({ coupleId: 'c2' });
    await submit('KQ7M4RTP');
    await waitFor(async () => expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBeNull());
    await AsyncStorage.setItem(PENDING_INVITE_KEY, 'KQ7M4RTP');
    await fireEvent.press(button(copy.nav.back));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/onboarding/invite'));
    expect(await AsyncStorage.getItem(PENDING_INVITE_KEY)).toBeNull();
  });
});

describe('paired', () => {
  const t = copy.paired;
  beforeEach(() => { mockCouple = couple({ user_id: 'u2', display_name: 'Sam' }); });

  test.each([
    ['Choose our Dream', t.dream, [['/(tabs)/dream'], ['/dream/new']]],
    ['Later', t.later, [['/(tabs)/today']]],
  ])('%s is remembered on this phone, for this couple', async (_, label, places) => {
    await ui(<Paired />);
    expect(screen.getByRole('header', { name: 'You and Sam are in this together' })).toBeTruthy();
    await fireEvent.press(button(label));
    await waitFor(() => expect([...mockRouter.dismissTo.mock.calls, ...mockRouter.push.mock.calls]).toEqual(places));
    expect(await readPairedSeen('c1')).toBe(true);
    expect(await readPairedSeen('c2')).toBe(false);
  });
  test('habits begun alone come before the Dream', async () => {
    mockHabits = [habitRow({ user_id: 'u1', sealed: false, favour_id: null })];
    await ui(<Paired />);
    expect(screen.getByText(t.habitsLine)).toBeTruthy();
    await fireEvent.press(button('Show Sam your habits'));
    await waitFor(() => expect(mockRouter.push.mock.calls).toEqual([['/habit/show']]));
    expect(mockRouter.dismissTo.mock.calls).toEqual([['/(tabs)/today']]);
  });
});
