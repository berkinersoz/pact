import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SvgXml } from 'react-native-svg';
import { landscape, scenery } from './art/scenery';
import { Billboard, landmarkOf } from './DreamPicture';
import { unread } from './Seal';
import { Text } from './Text';
import { curve, dark, radius, shadow, spacing, useTheme } from './theme';
import { usePress } from './usePress';

type PostcardProps = {
  postcard: string;
  title: string;
  caption?: string;
  selected?: boolean;
  tilt?: 'left' | 'right';
  onPress?: () => void;
};

/** The part of the landscape a postcard shows. */
const VIEW = { x: 60, y: 90, width: 292, height: 234 };

/** A ready-made picture for a Dream, on a slightly tilted card. As wide as its column. */
export function Postcard({ postcard, title, caption, selected = false, tilt = 'left', onPress }: PostcardProps) {
  const p = useTheme();
  const { style, ...press } = usePress();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ selected }} disabled={!onPress} onPress={onPress}
      style={{ transform: [{ rotate: tilt === 'left' ? '-1.5deg' : '1.5deg' }] }} {...press}>
      <Animated.View style={[styles.card, { backgroundColor: p.surface, borderColor: selected ? p.ink : p.surface, boxShadow: shadow(p) }, style]}>
        <PostcardArt postcard={postcard} />
        <View style={styles.words}>
          <Text variant="item">{title}</Text>
          {caption !== undefined && <Text variant="small" tone="muted">{caption}</Text>}
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** The drawing alone, as wide as its column. */
export function PostcardArt({ postcard }: { postcard: string }) {
  const p = useTheme();
  const landmark = landmarkOf({ kind: 'postcard', postcard });
  const colours = scenery(p === dark);
  const xml = useMemo(() => landscape(landmark, colours, p, `${VIEW.x} ${VIEW.y} ${VIEW.width} ${VIEW.height}`), [landmark, colours, p]);
  return (
    <View style={styles.art} {...unread}>
      <SvgXml xml={xml} width="100%" height="100%" />
      {landmark === null && <View style={styles.unknown}><Billboard picture={{ kind: 'postcard', postcard }} scale={0.45} /></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, ...curve, borderWidth: 3, padding: 5, paddingBottom: spacing.sm, gap: spacing.sm },
  art: { aspectRatio: 147 / 118, borderRadius: radius.small, ...curve, overflow: 'hidden' },
  unknown: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  words: { paddingHorizontal: 6 },
});
