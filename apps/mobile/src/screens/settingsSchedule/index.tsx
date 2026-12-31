import { localDate } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { cityOf } from '../../dates';
import { weekOf } from '../../dreamView';
import { errorMessage } from '../../errors';
import { useApiMutation, useCouple, useWeeks } from '../../queries';
import { clockIn, weekdayOf } from '../../schedule';
import { Button } from '../../ui/Button';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { snapTime, TimeField } from '../../ui/TimeField';
import { WeekdayPicker } from '../../ui/WeekdayPicker';
import { useToday } from '../../useToday';

const t = copy.settings;
type Schedule = { weekday: number; time: string };

/** The day and time you two look back at the week. A change holds from the next week. */
export function SettingsSchedule() {
  const p = useTheme();
  const router = useRouter();
  const couple = useCouple(), weeks = useWeeks();
  const today = useToday(couple.data?.couple.timezone ?? 'UTC');
  const save = useApiMutation<unknown, Schedule>('setSettleSchedule');
  const [edited, setEdited] = useState<Schedule | null>(null);
  if (!couple.data) return couple.isError ? <LoadFailed onRetry={() => { void couple.refetch(); }} /> : <Loading />;
  const { settle_weekday, settle_time, timezone } = couple.data.couple;
  const saved: Schedule = { weekday: settle_weekday, time: settle_time.slice(0, 5) };
  const value = edited ?? saved;
  const changed = value.weekday !== saved.weekday || value.time !== saved.time;
  const say = (s: Schedule) => t.dayAt(copy.schedule.weekdays[s.weekday]!.name, s.time);
  const week = weekOf(weeks.data?.weeks ?? [], today);
  const running = week && { weekday: weekdayOf(localDate(new Date(week.settle_opens_at), timezone)), time: clockIn(week.settle_opens_at, timezone) };
  return (
    <Screen title={t.title} onBack={() => router.back()}
      footer={<Button label={t.save} kind="primary" loading={save.isPending} disabled={!changed} onPress={() => save.mutate(value, { onSuccess: () => router.back() })} />}>
      <Text variant="display" accessibilityRole="header">{t.schedule}</Text>
      <Text variant="body" tone="muted">{t.scheduleLine}</Text>
      <WeekdayPicker value={value.weekday} onChange={(weekday) => setEdited({ ...value, weekday })} />
      <TimeField label={copy.schedule.time} detail={copy.schedule.zone(cityOf(timezone))} value={value.time} step={15}
        onChange={(time) => setEdited({ ...value, time: snapTime(time, 15) })} />
      <View accessibilityLiveRegion="polite" style={[styles.note, { backgroundColor: p.youSoft }]}>
        {running && <Text variant="body">{t.thisWeek(say(running))}</Text>}
        <Text variant="bodyStrong">{t.fromNext(say(value))}</Text>
      </View>
      {save.error && <Problem message={errorMessage(save.error)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ note: { borderRadius: radius.pill, ...curve, padding: spacing.lg, gap: spacing.xs } });
