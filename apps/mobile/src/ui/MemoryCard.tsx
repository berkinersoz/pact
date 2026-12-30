import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { FavourArt, tintOf } from './art/favourArt';
import { Text } from './Text';
import { curve, radius, shadow, spacing, useTheme } from './theme';
import { usePress } from './usePress';

type MemoryCardProps = {
  title: string;
  /** What someone wrote about it. Only the large card shows it. */
  line?: string;
  caption: string;
  photoUri?: string;
  /** From `artFor`. An unknown name shows a plain seal. */
  art: string;
  size: 'small' | 'large';
  tilt?: 'left' | 'right';
  onPress?: () => void;
};

/** A favour you both did, kept as a card. As wide as its column. */
export function MemoryCard({ title, line, caption, photoUri, art, size, tilt = 'left', onPress }: MemoryCardProps) {
  const p = useTheme();
  const { style, ...press } = usePress();
  const large = size === 'large';
  const card = (
    <Animated.View style={[styles.card, { backgroundColor: p.surface, boxShadow: shadow(p) }, style]}>
      <View style={[styles.picture, { aspectRatio: large ? 1.25 : 1.5, backgroundColor: tintOf(art) }]}>
        {photoUri !== undefined ? (
          <Image testID="photo" source={{ uri: photoUri }} contentFit="cover" style={StyleSheet.absoluteFill} />
        ) : (
          <FavourArt art={art} size={large ? 140 : 78} />
        )}
      </View>
      <View style={styles.words}>
        <Text variant={large ? 'heading' : 'item'}>{title}</Text>
        {large && line !== undefined && <Text variant="body">{line}</Text>}
        <Text variant="small" tone="muted">{caption}</Text>
      </View>
    </Animated.View>
  );
  const turn = { transform: [{ rotate: tilt === 'left' ? '-1.2deg' : '1.1deg' }] };
  if (!onPress) return <View style={turn}>{card}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${caption}`} onPress={onPress} style={turn} {...press}>{card}</Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, ...curve, padding: spacing.sm, paddingBottom: spacing.md, gap: spacing.sm },
  picture: { borderRadius: radius.small, ...curve, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  words: { paddingHorizontal: 6, gap: 2 },
});
