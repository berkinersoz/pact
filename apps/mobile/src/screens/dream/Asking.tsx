import { Pressable, StyleSheet } from 'react-native';
import { copy } from '../../copy';
import { Face } from '../../ui/Face';
import { Icon } from '../../ui/Icon';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';

/** Your partner's question, in violet. Opens the answer. */
export function Asking({ words, onPress }: { words: string; onPress: () => void }) {
  const p = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={words} accessibilityHint={copy.dream.answerHint} onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: p.partnerSoft }, pressed && styles.pressed]}>
      <Face who="partner" size={42} />
      <Text variant="item" style={styles.words}>{words}</Text>
      <Icon name="next" color={p.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.card, ...curve, padding: spacing.lg },
  pressed: { opacity: 0.7 },
  words: { flex: 1 },
});
