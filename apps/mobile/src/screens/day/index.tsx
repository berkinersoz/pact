import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { myHabits, openDays } from '../../habitView';
import { weekdayOf } from '../../schedule';
import { IconButton } from '../../ui/IconButton';
import { Loading } from '../../ui/Loading';
import { LoadFailed } from '../../ui/LoadFailed';
import { Problem } from '../../ui/Problem';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { spacing, useTheme } from '../../ui/theme';
import { useCheckIn } from '../../useCheckIn';
import { useHabitWorld } from '../../useHabitWorld';

const t = copy.day;

/** One day of a week that isn't settled: what you did, and what you forgot to mark. */
export function Day({ date: first }: { date: string }) {
  const router = useRouter();
  const p = useTheme();
  const { world, failed, retry } = useHabitWorld();
  const checkIn = useCheckIn();
  const [date, setDate] = useState(first);
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;

  const { name } = copy.schedule.weekdays[weekdayOf(date)]!;
  const today = date === world.today;
  const days = openDays(world);
  const at = days.indexOf(date);
  const rows = at < 0 ? [] : myHabits(world, date).filter((h) => !h.waiting || h.startsOn);
  const problem = checkIn.failed;
  const step = (by: number) => { const next = days[at + by]; if (at >= 0 && next) setDate(next); };
  return (
    <Sheet title={t.title(name, Number(date.slice(8)))} closeLabel={copy.nav.close} onClose={() => router.back()}>
      <View style={styles.top}>
        <Text variant="body" tone="muted" style={styles.words}>{at < 0 ? t.settled : t.line}</Text>
        {at >= 0 && (
          <View style={styles.buttons}>
            <IconButton icon="back" label={t.before} disabled={at === 0} onPress={() => step(-1)} />
            <IconButton icon="next" label={t.after} disabled={at === days.length - 1} onPress={() => step(1)} />
          </View>
        )}
      </View>
      {problem && <Problem message={problem.message} action={problem.retry ? copy.errors.retry : undefined} onAction={problem.retry ?? undefined} />}
      {at >= 0 && rows.length === 0 && <Text variant="body">{t.nothing}</Text>}
      <View>
        {rows.map((h) => (
          <View key={h.id} style={[styles.row, { borderColor: p.line }]}>
            <View style={styles.words}>
              <Text variant="heading">{h.name}</Text>
              <Text variant="small" tone="muted">{h.startsOn ? t.later : h.doneToday ? (today ? t.doneToday : t.done(name)) : today ? t.notYet : t.rest}</Text>
            </View>
            {!h.startsOn && h.doneToday && (
              <IconButton icon="camera" label={h.photoPath ? copy.habit.seePhoto(h.name) : copy.habit.addPhoto(h.name)}
                onPress={() => router.push(`/habit/photo?id=${h.id}&date=${date}` as never)} />
            )}
            {!h.startsOn && (h.doneToday
              ? <IconButton icon="check" tone="youSoft" label={copy.habit.undoFor(h.name)} onPress={() => checkIn.undo(h, date)} />
              : <IconButton icon="plus" label={copy.habit.markDone(h.name)} onPress={() => checkIn.done(h, date)} />)}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  words: { flex: 1 },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  row: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: 1, paddingVertical: spacing.md },
});
