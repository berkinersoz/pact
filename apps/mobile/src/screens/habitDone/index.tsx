import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { weekDates } from '@pact/core';
import { copy } from '../../copy';
import { weekOf } from '../../dreamView';
import { doneLine, myHabits, partnerName } from '../../habitView';
import { weekdayOf } from '../../schedule';
import { Button } from '../../ui/Button';
import { NightMoment } from '../../ui/NightMoment';
import { Seal } from '../../ui/Seal';
import { Text } from '../../ui/Text';
import { spacing } from '../../ui/theme';
import { WeekRing } from '../../ui/WeekRing';
import { Wipe } from '../../ui/Wipe';
import { useCheckIn } from '../../useCheckIn';
import { useHabitWorld } from '../../useHabitWorld';

const t = copy.habitDone;

/** Grows out of the seal that was held, over the tab bar, and says how the week stands. Closes if the check-in can't be saved. */
export function HabitDone({ id, date, from }: { id: string; date: string; from: { x: number; y: number; size: number } }) {
  const router = useRouter();
  const { world } = useHabitWorld();
  const { failed } = useCheckIn();
  const [covered, setCovered] = useState(false);
  const h = world && myHabits(world, date).find((x) => x.id === id);
  const lost = (failed?.habitId === id && failed.date === date) || (world !== null && !h);
  useEffect(() => { if (lost) router.back(); }, [lost, router]);
  if (lost || !world || !h) return null;
  if (!covered) return <Wipe from={from} size={from.size} onCovered={() => setCovered(true)} />;

  // The week on the phone holds this check-in from the first moment. Should a fresh read be without it, count it still.
  const all = h.count + (h.extra ?? 0) + (h.doneToday ? 0 : 1);
  const count = Math.min(all, h.target), extra = all - count;
  const week = weekOf(world.weeks, date);
  const days = week ? weekDates(week.week_start) : [];
  const done = new Set([date, ...world.checkins.filter((c) => c.habit_id === id).map((c) => c.local_date)]);
  const named = days.map((d) => ({ date: d, done: done.has(d), ...copy.schedule.weekdays[weekdayOf(d)]! }));
  const line = [
    t.count(count, h.target), extra > 0 ? t.extra(extra) : null, world.partner && t.sees(partnerName(world)),
  ].filter(Boolean).join(' ');
  return (
    <NightMoment title={h.name} heading={doneLine(all, h.target)} line={line}
      art={
        <WeekRing count={count} target={h.target} label={copy.habit.progress(count, h.target)}>
          <Seal size={136} fill="you"><Text variant="hero" tone="onFill" maxFontSizeMultiplier={1.4}>{all}</Text></Seal>
        </WeekRing>
      }
      actions={
        <>
          <Button kind="onNight" label={t.back} onPress={() => router.back()} />
          <Button kind="dark" label={t.details} onPress={() => router.replace(`/habit/${id}` as never)} />
        </>
      }>
      <View accessible accessibilityLabel={t.days(named.filter((d) => d.done).map((d) => d.name).join(', '))} style={styles.days}>
        {named.map((d) => (
          <View key={d.date} testID={d.done ? 'day-done' : 'day'} style={styles.day}>
            <Seal size={32} fill={d.done ? 'you' : 'off'} />
            <Text variant="small" tone="onDark" maxFontSizeMultiplier={1.2}>{d.short}</Text>
          </View>
        ))}
      </View>
    </NightMoment>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md, paddingTop: spacing.lg },
  day: { alignItems: 'center', gap: spacing.xs },
});
