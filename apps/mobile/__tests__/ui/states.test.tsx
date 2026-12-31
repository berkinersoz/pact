import { AccessibilityInfo, Platform } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Empty } from '../../src/ui/Empty';
import { Offline } from '../../src/ui/Offline';
import { Sheet } from '../../src/ui/Sheet';
import { Text } from '../../src/ui/Text';
import { Toast } from '../../src/ui/Toast';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const onHide = jest.fn(), onPress = jest.fn();
beforeEach(() => { jest.clearAllMocks(); jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); });
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

describe('spoken by VoiceOver, which has no live regions', () => {
  const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
  beforeEach(() => { expect(Platform.OS).toBe('ios'); });
  test('a toast, and each new message once', async () => {
    await render(<Toast message="Saved" onHide={onHide} />);
    await screen.rerender(<Toast message="Saved" onHide={() => {}} />);
    await screen.rerender(<Toast message="Couldn't save. Tap to try again." onPress={onPress} onHide={onHide} />);
    expect(said.mock.calls).toEqual([['Saved'], ["Couldn't save. Tap to try again."]]);
  });
  test('being offline', async () => {
    await render(<Offline message="You're offline." />);
    expect(said.mock.calls).toEqual([["You're offline."]]);
  });
});

describe('Toast', () => {
  test('is announced, and leaves after four seconds', async () => {
    await render(<Toast message="Saved" onHide={onHide} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Saved')).toBeTruthy();
    await wait(3900);
    expect(onHide).not.toHaveBeenCalled();
    await wait(200);
    expect(onHide).toHaveBeenCalledTimes(1);
  });
  test('stays while it can be tapped for another try', async () => {
    await render(<Toast message="Couldn't save. Tap to try again." onPress={onPress} onHide={onHide} />);
    await wait(60000);
    expect(onHide).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: "Couldn't save. Tap to try again." }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  test('a new message starts its own four seconds; a new parent render does not', async () => {
    await render(<Toast message="One" onHide={() => onHide()} />);
    await wait(3000);
    await screen.rerender(<Toast message="One" onHide={() => onHide()} />);
    await wait(1100);
    expect(onHide).toHaveBeenCalledTimes(1);
    await screen.rerender(<Toast message="Two" onHide={() => onHide()} />);
    await wait(3900);
    expect(onHide).toHaveBeenCalledTimes(1);
  });
  test('gone before its time, it says nothing more', async () => {
    await render(<Toast message="Saved" onHide={onHide} />);
    await screen.unmount();
    await wait(5000);
    expect(onHide).not.toHaveBeenCalled();
  });
});

test('Sheet has a title, one way out, and its content', async () => {
  const onClose = jest.fn();
  await render(<Sheet title="Change this habit" closeLabel="Close" onClose={onClose} footer={<Text variant="body">Foot</Text>}><Text variant="body">Inside</Text></Sheet>);
  expect(screen.getByRole('header', { name: 'Change this habit' })).toBeTruthy();
  for (const t of ['Inside', 'Foot']) expect(screen.getByText(t)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('Empty says what belongs here and offers one thing to do', async () => {
  const onAction = jest.fn();
  await render(<Empty title="Nothing owed" line="When a week slips, its favour lands here." action="Look through the favour menu" onAction={onAction} />);
  await fireEvent.press(screen.getByRole('button'));
  expect(onAction).toHaveBeenCalledTimes(1);
});

test('Offline is announced', async () => {
  await render(<Offline message="You're offline. Check-ins need a connection." />);
  expect(screen.getByRole('alert').props.accessibilityLiveRegion).toBe('polite');
  expect(screen.getByText("You're offline. Check-ins need a connection.")).toBeTruthy();
});
