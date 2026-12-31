import { StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { Button } from './Button';
import { Text } from './Text';
import { screenMargin, spacing, useTheme } from './theme';

/** Nothing could be loaded: say so, and offer to try again. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const p = useTheme();
  return (
    <View style={[styles.all, { backgroundColor: p.bg }]}>
      <Text variant="body" accessibilityRole="alert" style={styles.words}>{copy.errors.loadFailed}</Text>
      <Button label={copy.errors.retry} kind="primary" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1, justifyContent: 'center', gap: spacing.xl, padding: screenMargin },
  words: { textAlign: 'center' },
});
