import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { curve, radius, sizes, spacing, useTheme } from './theme';

/** One quiet line while there is no connection. */
export function Offline({ message }: { message: string }) {
  const p = useTheme();
  return (
    <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.box, { backgroundColor: p.field }]}>
      <Text variant="small" style={styles.words}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: sizes.tap, borderRadius: radius.pill, ...curve, justifyContent: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  words: { textAlign: 'center' },
});
