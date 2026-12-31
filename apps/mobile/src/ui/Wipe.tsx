import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Seal, unread } from './Seal';
import { motion, useTheme } from './theme';

type Point = { x: number; y: number };

/** How much a seal of `size` centred on `from` must grow to cover the whole screen. */
export function wipeScale(from: Point, size: number, screen: { width: number; height: number }): number {
  const farthest = Math.hypot(Math.max(from.x, screen.width - from.x), Math.max(from.y, screen.height - from.y));
  return farthest / ((size / 2) * 0.88); // the scallops dip to about 90% of the radius
}

const ease = Easing.bezier(0.77, 0, 0.175, 1);

/** Amber grows from a seal over the screen, then dark over the amber. `onCovered` runs once, when all is dark. */
export function Wipe({ from, size, onCovered }: { from: Point; size: number; onCovered: () => void }) {
  const p = useTheme();
  const screen = useWindowDimensions();
  const still = useReducedMotion();
  const amber = useSharedValue(0);
  const night = useSharedValue(0);
  const scale = wipeScale(from, size, screen);

  const covered = useRef(onCovered);
  useEffect(() => { covered.current = onCovered; });
  useEffect(() => {
    let gone = false;
    const done = () => { if (!gone) covered.current(); };
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    // With Reduce Motion `night` is a fade, which must still play.
    const step = (duration: number) => ({ duration, easing: ease, reduceMotion: ReduceMotion.Never });
    amber.set(withTiming(1, step(motion.wipe)));
    night.set(withDelay(still ? 0 : motion.wipe, withTiming(1, step(motion.seal), (finished) => {
      if (finished) scheduleOnRN(done);
    }), ReduceMotion.Never));
    return () => { gone = true; };
  }, [amber, night, still]);

  const amberStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (scale - 1) * amber.get() }] }));
  const nightStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, night.get() * 10),
    transform: [{ scale: 0.3 + (scale - 0.3) * night.get() }],
  }));
  const fade = useAnimatedStyle(() => ({ opacity: night.get() }));

  if (still) return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.night }, fade]} {...unread} />;
  const place = [styles.seal, { left: from.x - size / 2, top: from.y - size / 2 }];
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} {...unread}>
      <Animated.View style={[place, amberStyle]}><Seal size={size} fill="you" /></Animated.View>
      <Animated.View style={[place, nightStyle]}><Seal size={size} fill="dark" /></Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' }, seal: { position: 'absolute' } });
