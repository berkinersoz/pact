import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { Text } from './Text';
import { sizes, spacing, useTheme } from './theme';
import { useRoomy } from './useRoomy';

/** Monday first, as the week reads. The value is 0 for Sunday, as the API counts. */
const order = [1, 2, 3, 4, 5, 6, 0];

export function WeekdayPicker({ value, onChange }: { value: number; onChange: (weekday: number) => void }) {
  const p = useTheme();
  const roomy = useRoomy();
  return (
    <View accessibilityLabel={copy.schedule.dayLabel} style={[styles.row, !roomy && styles.start]}>
      {order.map((day) => {
        const on = day === value;
        const { name, short } = copy.schedule.weekdays[day]!;
        return (
          <Pressable key={day} testID="weekday" accessibilityRole="button" accessibilityLabel={name} accessibilityState={{ selected: on }}
            onPress={() => { if (!on) { Haptics.selectionAsync(); onChange(day); } }}
            style={[styles.day, { backgroundColor: on ? p.ink : p.surface, borderColor: on ? p.ink : p.line }]}>
            <Text variant="smallStrong" tone={on ? 'onInk' : 'ink'}>{short}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wraps instead of squeezing the 44-point targets on narrow phones and with large text.
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.xs },
  start: { justifyContent: 'flex-start' },
  day: { minWidth: 46, paddingHorizontal: spacing.xs, minHeight: 46, borderRadius: sizes.tap, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
