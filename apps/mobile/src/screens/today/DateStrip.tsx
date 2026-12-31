import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import type { weekStrip } from '../../habitView';
import { Text } from '../../ui/Text';
import { radius, sizes, spacing, useTheme } from '../../ui/theme';

/** The week's seven dates. One that can be filled in opens its day. */
export function DateStrip({ days, onOpen }: { days: ReturnType<typeof weekStrip>; onOpen: (date: string) => void }) {
  const p = useTheme();
  return (
    <View style={[styles.row, { borderColor: p.line }]}>
      {days.map((d) => {
        const inside = (
          <>
            <Text variant={d.today ? 'smallStrong' : 'small'} tone={d.today ? 'ink' : 'muted'} maxFontSizeMultiplier={1.1} numberOfLines={1}>{d.name}</Text>
            <View style={[styles.number, d.today && { backgroundColor: p.ink }]}>
              <Text variant={d.today ? 'smallStrong' : 'small'} tone={d.today ? 'onInk' : 'muted'} maxFontSizeMultiplier={1.4}>{d.day}</Text>
            </View>
          </>
        );
        const label = `${d.name} ${d.day}`;
        const cell = [styles.day, d.today && { borderColor: p.ink }];
        return d.canOpen
          ? <Pressable key={d.date} accessibilityRole="button" accessibilityLabel={copy.today.fill(label)} onPress={() => onOpen(d.date)}
              style={({ pressed }) => [cell, pressed && styles.pressed]}>{inside}</Pressable>
          : <View key={d.date} accessible accessibilityLabel={label} style={cell}>{inside}</View>;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: 1 },
  day: { flex: 1, minHeight: sizes.tap, alignItems: 'center', gap: spacing.xs, paddingBottom: spacing.sm, borderBottomWidth: 2, borderColor: 'transparent' },
  number: { minWidth: 36, borderRadius: radius.small, alignItems: 'center', paddingVertical: spacing.xs },
  pressed: { opacity: 0.6 },
});
