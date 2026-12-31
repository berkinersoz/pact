import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { radius, sizes, spacing, useTheme } from './theme';

type SegmentedProps<T extends string> = {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const p = useTheme();
  const choose = (next: T) => {
    if (next === value) return;
    Haptics.selectionAsync();
    onChange(next);
  };
  return (
    <View accessibilityLabel={label} style={[styles.track, { backgroundColor: p.field }]}>
      {options.map((o) => (
        <Pressable key={o.value} accessibilityRole="button" accessibilityLabel={o.label} accessibilityState={{ selected: o.value === value }}
          onPress={() => choose(o.value)} style={[styles.segment, o.value === value && { backgroundColor: p.surface }]}>
          <Text variant="smallStrong" style={styles.text}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', gap: spacing.xs, padding: spacing.xs, borderRadius: radius.pill + spacing.xs },
  segment: { flex: 1, minHeight: sizes.tap, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', padding: spacing.xs },
  text: { textAlign: 'center' },
});
