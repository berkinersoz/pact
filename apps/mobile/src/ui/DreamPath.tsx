import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { copy } from '../copy';
import { billboard, landscape, scenery, tick } from './art/scenery';
import { LAND, stepSpots, type Spot } from './dreamPath';
import { Billboard, landmarkOf, type Picture } from './DreamPicture';
import { Face } from './Face';
import { Seal, unread } from './Seal';
import { Text } from './Text';
import { dark, light, sizes, useTheme } from './theme';

export type { Picture } from './DreamPicture';

type DreamPathProps = {
  name: string;
  steps: number;
  taken: number;
  picture: Picture;
  /** Gets the step's number, from 1. Without it the path is only a picture. */
  onStep?: (step: number) => void;
};

/** Where the characters stand, seen from the middle of a step: side by side, just above it. */
const PAIR = { width: 74, height: 42, above: 16 };

/** The way to the Dream: one road, a seal for each step, both characters at the next one. Full screen width. */
export function DreamPath({ name, steps, taken, picture, onStep }: DreamPathProps) {
  const p = useTheme();
  const { width } = useWindowDimensions();
  const k = width / LAND.width;
  const landmark = landmarkOf(picture);
  const colours = scenery(p === dark);
  const xml = useMemo(() => landscape(landmark, colours, p), [landmark, colours, p]);
  const spots = stepSpots(steps).map((s) => ({ x: s.x * k, y: (s.y - LAND.top) * k }));

  return (
    <View style={{ backgroundColor: colours.sky0 }}>
      <View style={[styles.title, { minHeight: SKY * k }]} pointerEvents="none">
        <Text variant={name.length > 24 ? 'heading' : 'display'} accessibilityRole="header">{name}</Text>
      </View>
      <View style={{ height: LAND.height * k, marginTop: -SKY * k }}>
        <View accessible accessibilityRole="image" accessibilityLabel={copy.dream.progress(taken, steps)} style={StyleSheet.absoluteFill}>
          <SvgXml xml={xml} width={width} height={LAND.height * k} />
          {landmark === null && (
            <View style={[styles.at, { left: billboard.x * k, top: (billboard.y - LAND.top) * k }]}>
              <Billboard picture={picture} scale={k} />
            </View>
          )}
        </View>
        {spots.map((s, i) => <Step key={i} n={i + 1} at={s} taken={taken} onStep={onStep} />)}
        <Pair at={spots[Math.min(taken, steps - 1)]!} width={width} />
      </View>
    </View>
  );
}

/** How far down the landscape the sky is empty. A longer title pushes the landscape down. */
const SKY = 190;

function Step({ n, at, taken, onStep }: { n: number; at: Spot; taken: number; onStep?: (step: number) => void }) {
  const done = n <= taken;
  const next = n === taken + 1;
  const place = [styles.step, { left: at.x - sizes.tap / 2, top: at.y - sizes.tap / 2 }];
  const seal = (
    <Seal size={next ? 40 : 34} fill={done ? 'you' : next ? 'next' : 'ahead'}>
      {done ? (
        <Svg width={34} height={34} viewBox="0 0 100 100" {...unread}>
          <Path testID="tick" d={tick} fill="none" stroke={light.onFill} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      ) : (
        // On paper in both modes, so its colour doesn't follow the mode either.
        <Text variant="smallStrong" maxFontSizeMultiplier={1} style={{ color: next ? light.onFill : light.muted }}>{n}</Text>
      )}
    </Seal>
  );
  if (!onStep) return <View style={place} {...unread}>{seal}</View>;
  const label = done ? copy.dream.stepTaken(n) : next ? copy.dream.stepNext(n) : copy.dream.step(n);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => onStep(n)} style={place}>{seal}</Pressable>
  );
}

function Pair({ at, width }: { at: Spot; width: number }) {
  const still = useReducedMotion();
  const left = Math.min(width - PAIR.width - 4, Math.max(4, at.x - PAIR.width / 2));
  const top = at.y - PAIR.above - PAIR.height;
  const x = useSharedValue(left);
  const y = useSharedValue(top);
  useEffect(() => {
    const walk = { duration: still ? 0 : 600, easing: Easing.bezier(0.77, 0, 0.175, 1) };
    x.set(withTiming(left, walk));
    y.set(withTiming(top, walk));
  }, [left, top, still, x, y]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  return (
    <Animated.View style={[styles.pair, place]} pointerEvents="none">
      <Face who="you" size={42} />
      <View style={styles.partner}><Face who="partner" size={42} /></View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  title: { zIndex: 1, paddingTop: 108, paddingHorizontal: 24, paddingBottom: 8 },
  at: { position: 'absolute' },
  step: { position: 'absolute', width: sizes.tap, height: sizes.tap, alignItems: 'center', justifyContent: 'center' },
  pair: { position: 'absolute', left: 0, top: 0, flexDirection: 'row' },
  partner: { marginLeft: -10 },
});
