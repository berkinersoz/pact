import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';
import { Seal, unread } from './Seal';
import { SEAL_BOX, SEAL_PATH } from './seal';
import { motion, useTheme } from './theme';

type HoldSealProps = {
  size: number;
  /** Read as a button: "Morning walk, 1 of 3 this week. Double-tap when done." */
  label: string;
  onDone: () => void;
  disabled?: boolean;
  /** Drawn twice: in `ink`, and in `onFill` where the amber has risen over it. */
  children: (tone: 'ink' | 'onFill') => ReactNode;
};

const tick = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); };
const thud = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); };
// The fill says how far the hold is, so it also moves with Reduce Motion.
const rise = { duration: motion.hold, easing: Easing.linear, reduceMotion: ReduceMotion.Never };
const drain = { duration: 200, easing: Easing.bezier(0.23, 1, 0.32, 1), reduceMotion: ReduceMotion.Never };

/** Press and hold. A screen reader does it with one activation. */
export function HoldSeal({ size, label, onDone, disabled = false, children }: HoldSealProps) {
  const p = useTheme();
  const still = useReducedMotion();
  const fill = useSharedValue(0);

  const latest = useRef({ onDone, disabled });
  useEffect(() => { latest.current = { onDone, disabled }; });
  const ready = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const arm = useCallback(() => { ready.current = true; }, []);
  const finish = useCallback(() => {
    if (!ready.current || !mounted.current || latest.current.disabled) return;
    ready.current = false;
    thud();
    latest.current.onDone();
  }, []);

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
        .onStart(() => {
          scheduleOnRN(finish);
        })
        .onFinalize((_event, held) => {
          // After a full hold the amber stays until the wipe has covered it.
          fill.set(held ? withDelay(motion.wipe + motion.seal, withTiming(0, drain), ReduceMotion.Never) : withTiming(0, drain));
        }),
    [arm, disabled, fill, finish],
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
    <GestureDetector gesture={hold}>
      <Animated.View accessible accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
        accessibilityActions={[{ name: 'activate' }]}
        // A double-tap reaches iOS as a tap and Android as the action.
        onAccessibilityTap={() => { arm(); finish(); }}
        onAccessibilityAction={() => { arm(); finish(); }}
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
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  shade: { position: 'absolute', overflow: 'visible' },
  window: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
});
