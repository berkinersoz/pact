import { Pressable, StyleSheet } from 'react-native';
import { Text } from './Text';
import { sizes, spacing } from './theme';

/** A quiet way around the main action: underlined words, or red ones for an ending. */
export function LinkButton({ label, onPress, disabled = false, tone = 'ink' }: { label: string; onPress: () => void; disabled?: boolean; tone?: 'ink' | 'danger' }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.box, (pressed || disabled) && styles.dim]}>
      <Text variant={tone === 'danger' ? 'bodyStrong' : 'body'} tone={tone} style={[styles.line, tone === 'ink' && styles.under]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: sizes.tap, justifyContent: 'center', paddingHorizontal: spacing.md },
  line: { textAlign: 'center' },
  under: { textDecorationLine: 'underline' },
  dim: { opacity: 0.4 },
});
