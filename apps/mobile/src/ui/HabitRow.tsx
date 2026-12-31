import { StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import type { HabitView } from './HabitCarousel';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { curve, radius, screenMargin, spacing, useTheme } from './theme';

/** A habit in the list: the same check-in with one tap. */
export function HabitRow({ habit: h, onToggle }: { habit: HabitView; onToggle: (id: string) => void }) {
  const p = useTheme();
  const top = h.waiting?.line ?? copy.habit.progress(h.count, h.target);
  return (
    <View testID="habit-row" style={[styles.row, { backgroundColor: p.surface, borderColor: p.line }]}>
      <View style={styles.words}>
        <Text variant="small" tone="muted">{h.note === undefined ? top : `${top}. ${h.note}`}</Text>
        <Text variant="heading" tone={h.doneToday ? 'muted' : 'ink'} style={h.doneToday && styles.done}>{h.name}</Text>
      </View>
      {!h.waiting && (
        <IconButton icon={h.doneToday ? 'undo' : 'plus'} tone={h.doneToday ? 'youSoft' : 'field'}
          label={h.doneToday ? copy.habit.undoFor(h.name) : copy.habit.markDone(h.name)} onPress={() => onToggle(h.id)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderWidth: 1, borderRadius: radius.card, ...curve, paddingVertical: spacing.lg, paddingHorizontal: screenMargin,
  },
  words: { flex: 1, gap: spacing.xs },
  done: { textDecorationLine: 'line-through' },
});
