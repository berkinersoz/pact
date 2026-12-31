import { StyleSheet, View } from 'react-native';
import { Face } from '../../ui/Face';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';

/** What your partner wrote with it. */
export function Bubble({ words }: { words: string }) {
  const p = useTheme();
  return (
    <View style={styles.row}>
      <Face who="partner" size={42} />
      <View style={[styles.bubble, { backgroundColor: p.partnerSoft }]}><Text variant="body">{words}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  bubble: { flexShrink: 1, borderRadius: radius.pill, borderBottomLeftRadius: spacing.xs, ...curve, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
});
