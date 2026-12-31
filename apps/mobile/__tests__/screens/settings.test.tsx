import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { SettingsAccount } from '../../src/screens/settingsAccount';
import { Delete } from '../../src/screens/settingsAccount/Delete';
import { Leave } from '../../src/screens/settingsAccount/Leave';
import { SettingsNotify } from '../../src/screens/settingsNotify';
import { SettingsSchedule } from '../../src/screens/settingsSchedule';
import { coupleRow, dreamRow, memberRow, SAM, weekRow } from '../../test-rows';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: { auth: { signOut: jest.fn(async () => ({})), signInWithPassword: jest.fn(async () => ({ error: null })) } } }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const goes = async (name: string | RegExp, to: string) => { await press(name); expect(mockRouter.push).toHaveBeenLastCalledWith(to); };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  jest.clearAllMocks();
  resetWorld();
  api.mockReset().mockResolvedValue({});
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

// The phone's own picker can't be turned here, so a press stands for choosing 07:35.
jest.mock('../../src/ui/TimeField', () => ({
  ...jest.requireActual('../../src/ui/TimeField'),
  TimeField: ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text testID={label} onPress={() => onChange('07:35')}>{value}</Text>;
  },
}));
const { supabase } = jest.requireMock('../../src/supabase') as { supabase: { auth: { signOut: jest.Mock } } };
const t = copy.settings;
const open = (el: ReactElement) => render(<Providers>{el}</Providers>);

describe('settle-up', () => {
  beforeEach(() => { world.weeks = { ...world.weeks, weeks: [weekRow()] }; });
  test('a new day holds from next week; this week keeps its own', async () => {
    await open(<SettingsSchedule />);
    expect(button(t.save)).toBeDisabled();
    await fireEvent.press(screen.getByLabelText('Saturday'));
    await fireEvent.press(screen.getByTestId(copy.schedule.time));
    expect(screen.getByText('This week: Sunday 18:00')).toBeTruthy();
    expect(screen.getByText('From next week: Saturday 07:30')).toBeTruthy();
    await press(t.save);
    expect(api).toHaveBeenCalledWith('setSettleSchedule', { weekday: 6, time: '07:30' });
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });
  test('after a change, this week still says its own day', async () => {
    world.couple = coupleRow({ settle_weekday: 6, settle_time: '10:00:00' });
    await open(<SettingsSchedule />);
    expect(screen.getByText('This week: Sunday 18:00')).toBeTruthy();
    expect(screen.getByText('From next week: Saturday 10:00')).toBeTruthy();
  });
  test('a failure stays here', async () => {
    api.mockRejectedValueOnce(new ApiFailure('network', 'x'));
    await open(<SettingsSchedule />);
    await fireEvent.press(screen.getByLabelText('Saturday'));
    await press(t.save);
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });
});

describe('notifications', () => {
  const sw = (name = 'Sam checked in') => screen.getByRole('switch', { name });
  test('a switch moves at once, and back with a line if it can’t be saved', async () => {
    let fail = (_: Error) => {};
    api.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    await open(<SettingsNotify />);
    await fireEvent(sw(), 'valueChange', false);
    await waitFor(() => expect(sw().props.value).toBe(false));
    expect(api).toHaveBeenCalledWith('updateMe', { notify: { habits: true, checkins: false, favours: true, weeks: true } });
    await act(async () => fail(new ApiFailure('network', 'x')));
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(sw().props.value).toBe(true);
  });
  test('the reminder takes any minute', async () => {
    await open(<SettingsNotify />);
    await fireEvent.press(screen.getByTestId(t.reminder));
    expect(api).toHaveBeenCalledWith('updateMe', { reminderTime: '07:35' });
  });
  test('without a partner', async () => {
    world.partner = null;
    await open(<SettingsNotify />);
    expect(sw('Your partner checked in')).toBeTruthy();
  });
});

describe('account', () => {
  test('a new name, and signing out', async () => {
    world.partner = memberRow({ user_id: SAM, display_name: 'Sam', created_at: '2026-10-05T10:00:00Z' });
    world.me = memberRow({ created_at: '2026-10-01T10:00:00Z' });
    await open(<SettingsAccount />);
    expect(screen.getByText('With Sam since October')).toBeTruthy();
    expect(screen.getByText('alex@example.com')).toBeTruthy();
    expect(screen.queryByRole('button', { name: t.saveName })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText(t.name), ' Alexis ');
    await press(t.saveName);
    expect(api).toHaveBeenCalledWith('updateMe', { displayName: 'Alexis' });
    await press(t.signOut);
    // Only this phone, which also works without a connection.
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });
  test('alone there is nobody to leave, but the account can go', async () => {
    world.partner = null;
    await open(<SettingsAccount />);
    expect(screen.queryByRole('button', { name: /^Leave/ })).toBeNull();
    await goes(t.remove, '/settings/delete');
  });
});

describe('leaving', () => {
  test('names your partner and the Dream; staying comes first', async () => {
    world.dreams = { dreams: [dreamRow()], offers: [] };
    await open(<Leave />);
    expect(screen.getByRole('header', { name: 'Leave Pact with Sam?' })).toBeTruthy();
    expect(screen.getByText(/A weekend in Lisbon” stops here\. Nothing is owed/)).toBeTruthy();
    const all = screen.getAllByRole('button');
    expect(all.indexOf(button(t.stay))).toBeLessThan(all.indexOf(button(t.leaveNow)));
    await press(t.stay);
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(api).not.toHaveBeenCalled();
    await press(t.leaveNow);
    expect(api).toHaveBeenCalledWith('leaveCouple', {});
  });
  test('if your partner left first, it closes', async () => {
    world.partner = null;
    await open(<Leave />);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });
});

describe('deleting', () => {
  test('only with the word, once, and then you are signed out', async () => {
    await open(<Delete />);
    expect(button(t.removeNow)).toBeDisabled();
    const type = (v: string) => fireEvent.changeText(screen.getByLabelText(t.removeLabel), v);
    await type('delete');
    expect(button(t.removeNow)).toBeDisabled();
    await type('DELETE');
    await press(t.removeNow);
    await waitFor(() => expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' }));
    await waitFor(() => expect(button(t.removeNow)).toBeDisabled());
    await press(t.removeNow);
    expect(api).toHaveBeenCalledTimes(1);
  });
  test('a failure can be tried again', async () => {
    api.mockRejectedValueOnce(new ApiFailure('network', 'x'));
    await open(<Delete />);
    await fireEvent.changeText(screen.getByLabelText(t.removeLabel), 'DELETE');
    await press(t.removeNow);
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
    expect(button(t.removeNow)).toBeEnabled();
  });
});
