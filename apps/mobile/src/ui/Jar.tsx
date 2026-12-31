import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  cubicBezier, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming,
} from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { artFor, FavourArt, tintOf } from './art/favourArt';
import { body, glass, glint, heart, JAR, medals, notes, sparkles } from './art/jar';
import { Seal, unread } from './Seal';
import { Text } from './Text';
import { curve, dark, light, useTheme } from './theme';

export type JarItem = { id: string; text: string; from: 'you' | 'partner' };

type JarProps = {
  kind: 'todo' | 'done';
  items: JarItem[];
  /** The jar being looked into is large; the other stands beside it at half the size. */
  open: boolean;
  /** Says how many there really are: only six are drawn. */
  label: string;
  /** Set it to true for each shake, then back. */
  shaking?: boolean;
  onPress: () => void;
};

const settle = cubicBezier(0.23, 1, 0.32, 1);
const SHAKE = 520;

/** A glass jar with the favours in it. Grows from its bottom left corner, so it stays on the shelf. */
export function Jar({ kind, items, open, label, shaking = false, onPress }: JarProps) {
  const p = useTheme();
  const g = glass[p === dark ? 'dark' : 'light'];
  const still = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!shaking) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (still) return;
    const to = (deg: number) => withTiming(deg, { duration: SHAKE / 4, easing: Easing.bezier(0.77, 0, 0.175, 1) });
    turn.set(withSequence(to(9), to(-9), to(6), to(0)));
  }, [shaking, still, turn]);
  const shake = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get()}deg` }] }));

  const done = kind === 'done';
  const inside = items.slice(0, notes.length);
  return (
    <Animated.View testID="jar-size" style={[styles.jar, styles.corner, {
      transform: [{ scale: open ? 1 : 0.5 }],
      transitionProperty: 'transform', transitionDuration: still ? 0 : 450, transitionTimingFunction: settle,
    }]}>
      <Animated.View testID="jar-shake" style={[styles.foot, shake]}>
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: open }} onPress={onPress} style={styles.jar}>
          <Svg style={styles.layer} width={JAR.width} height={JAR.height} viewBox={JAR.box} {...unread}>
            <Path d={body} fill={g[kind]} />
          </Svg>
          {inside.map((item, i) => (done ? <Medal key={item.id} item={item} i={i} /> : <Note key={item.id} item={item} i={i} />))}
          <Svg style={styles.layer} width={JAR.width} height={JAR.height} viewBox={JAR.box} {...unread}>
            {done && inside.length > 0 && <Path d={sparkles} fill={p.you} />}
            <Path d={body} fill="none" stroke={g.outline} strokeWidth={4} />
            <Path d={glint} stroke={p.onNight} strokeOpacity={g.glint} strokeWidth={8} strokeLinecap="round" />
            <Rect x={82} y={26} width={186} height={38} rx={14} fill={done ? p.you : g.outline} stroke={g.outline} strokeWidth={4} />
            {done && <Path d={heart} fill={p.onFill} />}
          </Svg>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

/** Puts something of this size where the board has it. */
const at = ([x, y, deg]: readonly [number, number, number], width: number, height: number) => ({
  position: 'absolute' as const, width, height,
  left: (x - JAR.left) * JAR.scale - width / 2, top: (y - JAR.top) * JAR.scale - height / 2,
  transform: [{ rotate: `${deg}deg` }],
});

/** A slip of paper: the same colours in both modes. Its words are a drawing; the list below the jar has them to read. */
function Note({ item, i }: { item: JarItem; i: number }) {
  return (
    <View testID="note" {...unread}
      style={[styles.note, at(notes[i]!, 91, 46), { backgroundColor: item.from === 'you' ? light.you : light.partnerSoft }]}>
      <Text variant="tab" tone="onFill" numberOfLines={2} maxFontSizeMultiplier={1} style={styles.words}>{item.text}</Text>
    </View>
  );
}

function Medal({ item, i }: { item: JarItem; i: number }) {
  const art = artFor(item.text);
  return (
    <View testID="medal" {...unread} style={at(medals[i]!, 56, 56)}>
      <Seal size={56} fill={item.from === 'you' ? 'you' : 'partner'}>
        <View style={[styles.plate, { backgroundColor: tintOf(art) }]}><FavourArt art={art} size={30} /></View>
      </Seal>
    </View>
  );
}

/** The board the jars stand on. The screen draws it once behind them. */
export function Shelf() {
  const [top, edge] = glass[useTheme() === dark ? 'dark' : 'light'].shelf;
  return (
    <View {...unread}>
      <View style={{ height: 18, backgroundColor: top }} />
      <View style={{ height: 10, backgroundColor: edge }} />
    </View>
  );
}

const styles = StyleSheet.create({
  jar: { width: JAR.width, height: JAR.height },
  corner: { transformOrigin: 'left bottom' },
  foot: { transformOrigin: 'center bottom' },
  layer: { position: 'absolute' },
  note: { borderRadius: 9, ...curve, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  words: { textAlign: 'center' },
  plate: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
