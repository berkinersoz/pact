import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { Face } from './Face';
import { Text } from './Text';
import { curve, radius, spacing, useTheme } from './theme';

/** The empty place beside you, while you play alone. */
export function InviteCard({ onPress }: { onPress: () => void }) {
  const p = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={copy.inviteCard.title} accessibilityHint={copy.inviteCard.line} onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: p.partnerSoft }, pressed && styles.pressed]}>
      <Face who="partner" size={76} mood="wink" />
      <View style={styles.words}>
        <Text variant="heading">{copy.inviteCard.title}</Text>
        <Text variant="small">{copy.inviteCard.line}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 160, flexDirection: 'row', alignItems: 'center', gap: spacing.lg, borderRadius: radius.card, ...curve, padding: spacing.xl },
  pressed: { opacity: 0.7 },
  words: { flex: 1, gap: spacing.xs },
});
