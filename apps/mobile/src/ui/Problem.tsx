import { StyleSheet, View } from 'react-native';
import { Button } from './Button';
import { Text } from './Text';
import { curve, radius, spacing, useTheme } from './theme';
import { useAnnounce } from './useAnnounce';

/** What went wrong, beside the thing it went wrong with. */
export function Problem({ message, action, onAction }: { message: string; action?: string; onAction?: () => void }) {
  const p = useTheme();
  useAnnounce(message);
  return (
    <View style={[styles.box, { backgroundColor: p.youSoft }]}>
      <Text variant="small" accessibilityRole="alert" accessibilityLiveRegion="polite">{message}</Text>
      {action !== undefined && onAction && <Button label={action} kind="pill" onPress={onAction} />}
    </View>
  );
}

const styles = StyleSheet.create({ box: { borderRadius: radius.pill, ...curve, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md, alignItems: 'flex-start' } });
