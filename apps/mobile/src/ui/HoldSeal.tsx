import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { copy } from '../copy';
import { Seal, unread } from './Seal';
import { SEAL_BOX, SEAL_PATH } from './seal';
import { motion, useTheme } from './theme';

export type Point = { x: number; y: number };

type HoldSealProps = {
  size: number;
  /** Read as a button: "Morning walk, 1 of 3 this week. Double-tap when done." */
  label: string;
  /** `at` is the seal's middle in the window; a screen reader has none. */
  onDone: (at: Point | null) => void;
  /** A short tap, or the second action of a screen reader. */
  onOpen?: () => void;
  /** Drawn over the seal and its amber. */
  outline?: ReactNode;
  disabled?: boolean;
  /** It is being saved: the seal stays full, and can't be pressed. */
  busy?: boolean;
  /** Drawn twice: in `ink`, and in `onFill` where the amber has risen over it. */
  children: (tone: 'ink' | 'onFill') => ReactNode;
};

const tick = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); };
const thud = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };
// The fill says how far the hold is, so it also moves with Reduce Motion.
const rise = { duration: motion.hold, easing: Easing.linear, reduceMotion: ReduceMotion.Never };
const drain = { duration: 200, easing: Easing.bezier(0.23, 1, 0.32, 1), reduceMotion: ReduceMotion.Never };

/** Longer than this is a hold let go early, which does nothing. */
const TAP = 250;

/** Press and hold. A screen reader does it with one activation. */
export function HoldSeal({ size, label, onDone, onOpen, outline, disabled: off = false, busy = false, children }: HoldSealProps) {
  const p = useTheme();
  const still = useReducedMotion();
  const fill = useSharedValue(0);
  const stay = useSharedValue(false);
  const disabled = off || busy;

  const latest = useRef({ onDone, onOpen, disabled });
  useEffect(() => { latest.current = { onDone, onOpen, disabled }; });
  const ready = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const arm = useCallback(() => { ready.current = true; }, []);
  const open = useCallback(() => { if (mounted.current) latest.current.onOpen?.(); }, []);
  const finish = useCallback((x?: number, y?: number) => {
    if (!ready.current || !mounted.current || latest.current.disabled) return;
    ready.current = false;
    thud();
    latest.current.onDone(x === undefined || y === undefined ? null : { x, y });
  }, []);

  const was = useRef(busy);
  useEffect(() => {
    if (was.current === busy) return;
    was.current = busy;
    stay.set(busy);
    fill.set(withTiming(busy ? 1 : 0, drain));
  }, [busy, fill, stay]);

  const hold = useMemo(
    () =>
      Gesture.LongPress()
        .withTestId('hold')
        .enabled(!disabled)
        .minDuration(motion.hold)
        .maxDistance(motion.holdSlop)
        .onBegin(() => {
          scheduleOnRN(arm);
          fill.set(withTiming(1, rise));
        })
        .onStart((e) => {
          // Where the finger is, less where it is on the seal.
          if (e.absoluteX === undefined) scheduleOnRN(finish);
          else scheduleOnRN(finish, e.absoluteX - e.x + size / 2, e.absoluteY - e.y + size / 2);
        })
        .onFinalize((_event, held) => {
          if (stay.get()) return;
          // After a full hold the amber stays until the wipe has covered it.
          fill.set(held ? withDelay(motion.wipe + motion.seal, withTiming(0, drain), ReduceMotion.Never) : withTiming(0, drain));
        }),
    [arm, disabled, fill, finish, size, stay],
  );
  const either = useMemo(
    () => Gesture.Exclusive(hold, Gesture.Tap().withTestId('tap').maxDuration(TAP).maxDistance(motion.holdSlop).onEnd((_event, tapped) => {
      if (tapped) scheduleOnRN(open);
    })),
    [hold, open],
  );

  useAnimatedReaction(
    () => Math.floor(fill.get() * 4),
    (quarter, before) => {
      if (before !== null && quarter > before && quarter < 4) scheduleOnRN(tick);
    },
  );

  const grow = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : 1 + fill.get() * 0.06 }] }));
  // A window that slides up over a drawing that stays where it is.
  const window = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - fill.get()) * size }] }));
  const drawing = useAnimatedStyle(() => ({ transform: [{ translateY: (fill.get() - 1) * size }] }));

  return (
    <GestureDetector gesture={either}>
      <Animated.View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled, busy }}
        accessibilityActions={[{ name: 'activate' }, ...(onOpen ? [{ name: 'details', label: copy.habit.details }] : [])]}
        // A double-tap reaches iOS as a tap and Android as the action.
        onAccessibilityTap={() => { arm(); finish(); }}
        onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'details') open(); else { arm(); finish(); } }}
        style={[{ width: size, height: size }, grow]}>
        <Svg style={styles.shade} width={size} height={size} viewBox={`0 0 ${SEAL_BOX} ${SEAL_BOX}`} {...unread}>
          {[1, 2, 3, 4].map((y) => <Path key={y} d={SEAL_PATH} fill={p.sealShade} transform={`translate(0 ${y})`} />)}
        </Svg>
        <Seal size={size} fill="white">{children('ink')}</Seal>
        <Animated.View style={[styles.window, window]} pointerEvents="none" {...unread}>
          <Animated.View style={drawing}>
            <Seal size={size} fill="you">{children('onFill')}</Seal>
          </Animated.View>
        </Animated.View>
        {outline}
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', overflow: 'visible' },
  window: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
});
