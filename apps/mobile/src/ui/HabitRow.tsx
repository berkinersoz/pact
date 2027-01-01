import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { Button } from './Button';
import type { HabitView } from './HabitCarousel';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { curve, radius, screenMargin, spacing, useTheme } from './theme';

type HabitRowProps = {
  habit: HabitView;
  onDone: (id: string) => void;
  onUndo: (id: string) => void;
  onTakeBack?: (id: string) => void;
  onOpen?: (id: string) => void;
  onPhoto?: (id: string) => void;
};

/** A habit in the list: the same check-in with one tap. */
export function HabitRow({ habit: h, onDone, onUndo, onTakeBack, onOpen, onPhoto }: HabitRowProps) {
  const p = useTheme();
  const top = h.waiting?.line ?? copy.habit.progress(h.count, h.target);
  const line = h.note === undefined ? top : `${top}. ${h.note}`;
  const under = h.waiting?.detail ?? h.half;
  const words = (
    <>
      <Text variant="small" tone="muted">{line}</Text>
      <Text variant="heading" tone={h.doneToday ? 'muted' : 'ink'} style={h.doneToday && styles.done}>{h.name}</Text>
      {under !== undefined && <Text variant="small" tone="muted">{under}</Text>}
    </>
  );
  return (
    <View testID="habit-row" style={[styles.row, { backgroundColor: p.surface, borderColor: p.line }]}>
      <View style={styles.words}>
        {onOpen
          ? <Pressable accessibilityRole="button" accessibilityLabel={copy.habit.detailsOf(h.name, under === undefined ? line : `${line}. ${under}`)}
              onPress={() => onOpen(h.id)} style={({ pressed }) => [styles.part, pressed && styles.pressed]}>{words}</Pressable>
          : <View style={styles.part}>{words}</View>}
        {h.waiting?.action !== undefined && <Button kind="pill" label={h.waiting.action} onPress={() => onTakeBack?.(h.id)} />}
      </View>
      {!h.waiting && h.doneToday && onPhoto && (
        <IconButton icon="camera" label={h.photoPath ? copy.habit.seePhoto(h.name) : copy.habit.addPhoto(h.name)} onPress={() => onPhoto(h.id)} />
      )}
      {!h.waiting && (
        <IconButton icon={h.doneToday ? 'undo' : 'plus'} tone={h.doneToday ? 'youSoft' : 'field'}
          label={h.doneToday ? copy.habit.undoFor(h.name) : copy.habit.markDone(h.name)} onPress={() => (h.doneToday ? onUndo : onDone)(h.id)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    borderWidth: 1, borderRadius: radius.card, ...curve, paddingVertical: spacing.lg, paddingHorizontal: screenMargin,
  },
  words: { flex: 1, gap: spacing.md },
  part: { gap: spacing.xs },
  pressed: { opacity: 0.6 },
  done: { textDecorationLine: 'line-through' },
});
