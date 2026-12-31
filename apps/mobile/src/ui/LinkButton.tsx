import { Pressable, StyleSheet } from 'react-native';
import { Text } from './Text';
import { sizes, spacing } from './theme';

/** A quiet way around the main action: underlined words. */
export function LinkButton({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.box, (pressed || disabled) && styles.dim]}>
      <Text variant="body" style={styles.line}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: sizes.tap, justifyContent: 'center', paddingHorizontal: spacing.md },
  line: { textDecorationLine: 'underline', textAlign: 'center' },
  dim: { opacity: 0.4 },
});
