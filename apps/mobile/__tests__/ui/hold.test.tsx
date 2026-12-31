import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { HoldSeal } from '../../src/ui/HoldSeal';
import { NightScreen } from '../../src/ui/NightScreen';
import { Text } from '../../src/ui/Text';
import { motion } from '../../src/ui/theme';
import { Wipe, wipeScale } from '../../src/ui/Wipe';
import { hidden } from '../../test-tree';

jest.mock('expo-haptics');
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: jest.fn(() => false),
}));

const done = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

const seal = (disabled = false) => (
  <GestureHandlerRootView>
    <HoldSeal size={286} label="Morning walk, 1 of 3 this week. Double-tap when done." disabled={disabled} onDone={done}>
      {(tone) => <Text variant="display" tone={tone}>Morning walk</Text>}
    </HoldSeal>
  </GestureHandlerRootView>
);
// The phone decides when a press is long enough or has moved too far, from these settings.
// The test then plays what the phone reports.
const gesture = () => getByGestureTestId('hold') as unknown as { config: Record<string, unknown>; handlers: Record<string, (...a: unknown[]) => void> };
const report = (...steps: ('begin' | 'start' | 'done' | 'cancelled')[]) =>
  act(async () => {
    const h = gesture().handlers;
    for (const s of steps) {
      if (s === 'begin') h.onBegin!({});
      if (s === 'start') h.onStart!({});
      if (s === 'done') h.onFinalize!({}, true);
      if (s === 'cancelled') h.onFinalize!({}, false);
      jest.advanceTimersByTime(20);
    }
  });
const activate = () => fireEvent(screen.getByRole('button'), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });

test('a VoiceOver double-tap does it once: iOS sends it as a tap, not as an action', async () => {
  await render(seal());
  await fireEvent(screen.getByRole('button'), 'accessibilityTap');
  expect(done).toHaveBeenCalledTimes(1);
});
test('a hold takes 0.9 seconds and ends after a 10-point move', async () => {
  await render(seal());
  expect(gesture().config).toMatchObject({ minDurationMs: motion.hold, maxDist: motion.holdSlop });
  expect([motion.hold, motion.holdSlop]).toEqual([900, 10]);
});

test('a full hold is done once', async () => {
  await render(seal());
  await report('begin', 'start', 'done');
  expect(done).toHaveBeenCalledTimes(1);
});

test('a tap opens, and a hold let go early does nothing', async () => {
  const open = jest.fn();
  await render(<GestureHandlerRootView><HoldSeal size={286} label="x" onDone={done} onOpen={open}>{() => null}</HoldSeal></GestureHandlerRootView>);
  const tap = getByGestureTestId('tap') as unknown as { config: Record<string, unknown>; handlers: Record<string, (...a: unknown[]) => void> };
  expect(tap.config).toMatchObject({ maxDurationMs: 250, maxDist: motion.holdSlop });
  await report('begin', 'cancelled');
  expect(open).not.toHaveBeenCalled();
  await act(async () => { tap.handlers.onEnd!({}, false); tap.handlers.onEnd!({}, true); jest.advanceTimersByTime(20); });
  expect(open).toHaveBeenCalledTimes(1);
  expect(done).not.toHaveBeenCalled();
});

test('letting go early or moving sideways does nothing', async () => {
  await render(seal());
  await report('begin', 'cancelled');
  expect(done).not.toHaveBeenCalled();
});

test('one hold reported twice still counts once; the next hold counts again', async () => {
  await render(seal());
  await report('begin', 'start', 'start', 'done');
  expect(done).toHaveBeenCalledTimes(1);
  await report('begin', 'start', 'done');
  expect(done).toHaveBeenCalledTimes(2);
});

test('a screen reader does it with one activation', async () => {
  await render(seal());
  await activate();
  expect(done).toHaveBeenCalledTimes(1);
});

test('a disabled seal takes neither', async () => {
  await render(seal(true));
  expect(gesture().config.enabled).toBe(false);
  await activate();
  expect(done).not.toHaveBeenCalled();
});

test('a seal that is gone mid-hold does nothing', async () => {
  await render(seal());
  const h = gesture().handlers;
  await act(async () => { h.onBegin!({}); });
  await screen.unmount();
  await act(async () => { h.onStart!({}); jest.advanceTimersByTime(20); });
  expect(done).not.toHaveBeenCalled();
});

test('the text is drawn twice, for the two colours, and read once', async () => {
  await render(seal());
  expect(screen.getAllByText('Morning walk', hidden)).toHaveLength(2);
  expect(screen.getAllByRole('button')).toHaveLength(1);
});

test.each([[390, 844], [320, 568], [440, 956]])('the wipe covers a %i by %i screen from any corner', (width, height) => {
  for (const x of [0, width / 2, width]) for (const y of [0, height / 2, height]) {
    const reach = (286 / 2) * 0.9 * wipeScale({ x, y }, 286, { width, height }); // the shape's inner radius is over 90%
    for (const cx of [0, width]) for (const cy of [0, height]) expect(reach).toBeGreaterThanOrEqual(Math.hypot(cx - x, cy - y));
  }
});

test.each([[false], [true]])('the wipe says once that the screen is covered (Reduce Motion: %s)', async (still) => {
  jest.mocked(useReducedMotion).mockReturnValue(still);
  await render(<Wipe from={{ x: 195, y: 400 }} size={286} onCovered={done} />);
  await act(async () => { jest.advanceTimersByTime(200); });
  expect(done).not.toHaveBeenCalled();
  await act(async () => { jest.advanceTimersByTime(3000); });
  expect(done).toHaveBeenCalledTimes(1);
  expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
});

test('the dark screen shows its children', async () => {
  await render(<NightScreen><Text variant="body" tone="onDark">Habit sealed</Text></NightScreen>);
  expect(screen.getByText('Habit sealed')).toBeTruthy();
});
