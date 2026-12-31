import { StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { spacing, useTheme } from './theme';

/** Where you are in something that takes a few screens. */
export function Steps({ at, of }: { at: number; of: number }) {
  const p = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={copy.nav.step(at, of)} style={styles.row}>
      {Array.from({ length: of }, (_, i) => (
        <View key={i} style={[styles.dot, i + 1 === at && styles.here, { backgroundColor: i < at ? p.ink : p.line }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  here: { width: 22 },
});
