import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { curve, radius, spacing, useTheme } from './theme';
import { useAnnounce } from './useAnnounce';

/** What went wrong, beside the thing it went wrong with. */
export function Problem({ message }: { message: string }) {
  const p = useTheme();
  useAnnounce(message);
  return (
    <View style={[styles.box, { backgroundColor: p.youSoft }]}>
      <Text variant="small" accessibilityRole="alert" accessibilityLiveRegion="polite">{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({ box: { borderRadius: radius.pill, ...curve, paddingHorizontal: spacing.lg, paddingVertical: spacing.md } });
