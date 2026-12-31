import { localDate } from '@pact/core';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { weekOf } from '../../dreamView';
import { useCouple, useLeftPartner, useMe, useWeeks } from '../../queries';
import { clockIn, weekdayOf } from '../../schedule';
import { togetherSince, wasLeft } from '../../together';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { InviteCard } from '../../ui/InviteCard';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Offline } from '../../ui/Offline';
import { Problem } from '../../ui/Problem';
import { Group, Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { useDemoSwitch } from '../../useDemoSwitch';
import { useToday } from '../../useToday';

const t = copy.us;

/** The two of you, this week, and the settings. */
export function Us() {
  const p = useTheme();
  const router = useRouter();
  const me = useMe(), couple = useCouple(), weeks = useWeeks();
  const today = useToday(couple.data?.couple.timezone ?? 'UTC');
  const demo = useDemoSwitch(me.data?.email);
  const left = !!couple.data && wasLeft(couple.data);
  const leftName = useLeftPartner(couple.data?.couple, left).data;
  const reads = [me, couple, weeks];
  const failing = reads.some((r) => r.isError);
  if (!me.data?.member || !couple.data || !weeks.data) {
    return failing ? <LoadFailed onRetry={() => { for (const r of reads) if (r.isError) void r.refetch(); }} /> : <Loading />;
  }
  const you = me.data.member;
  const { couple: ours, partner } = couple.data;
  const week = weekOf(weeks.data.weeks, today);
  const first = !weeks.data.weeks.some((w) => w.status === 'final');
  // The running week keeps the day it started with. The first one starts with your first habit.
  const day = week ? weekdayOf(localDate(new Date(week.settle_opens_at), ours.timezone)) : ours.settle_weekday;
  const settles = { day: copy.schedule.weekdays[day]!.name, time: week ? clockIn(week.settle_opens_at, ours.timezone) : ours.settle_time.slice(0, 5) };
  const to = (path: string) => () => router.push(path as never);
  return (
    <Screen tab>
      <View style={styles.top}>
        <View style={styles.faces}>
          <Face who="you" size={100} />
          {partner && <View style={styles.partner}><Face who="partner" size={100} /></View>}
        </View>
        <Text variant="display" accessibilityRole="header" style={styles.middle}>{partner ? t.names(you.display_name, partner.display_name) : t.alone(you.display_name)}</Text>
        <Text variant="body" tone="muted" style={styles.middle}>{partner ? t.since(togetherSince(couple.data, today)!) : left ? t.left(leftName ?? copy.partnerStart) : t.place}</Text>
      </View>
      {failing && <Offline message={copy.offline} />}
      {!partner && <InviteCard onPress={to('/onboarding/invite')} />}
      {partner && (
        <View style={[styles.card, { backgroundColor: p.surface }]}>
          <Text variant="heading" accessibilityRole="header">{first ? t.firstWeek : t.thisWeek}</Text>
          <Text variant="body" tone="muted">{first ? t.firstSettles(settles.day, settles.time) : t.settles(settles.day, settles.time)}</Text>
        </View>
      )}
      <View style={styles.part}>
        <Text variant="heading" accessibilityRole="header">{t.settings}</Text>
        <Group>
          <Row label={copy.settings.schedule} value={`${copy.schedule.weekdays[ours.settle_weekday]!.short} ${ours.settle_time.slice(0, 5)}`} onPress={to('/settings/schedule')} />
          <Row label={copy.settings.reminder} value={you.reminder_time.slice(0, 5)} onPress={to('/settings/notifications')} />
          <Row label={copy.settings.notifications} value={Object.values(you.notify).some(Boolean) ? t.on : t.off} onPress={to('/settings/notifications')} />
          <Row label={copy.settings.account} onPress={to('/settings/account')} />
        </Group>
      </View>
      {demo && (
        <>
          {demo.failed && <Problem message={copy.demo.error} />}
          <Button label={copy.demo.switchTo(demo.name)} kind="light" loading={demo.busy} onPress={() => void demo.go()} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: spacing.xs },
  faces: { flexDirection: 'row' },
  partner: { marginLeft: -spacing.xl },
  middle: { textAlign: 'center' },
  card: { borderRadius: radius.card, ...curve, padding: spacing.xl, gap: spacing.sm },
  part: { gap: spacing.md },
});
