import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { useApiMutation, useCouple, useMe } from '../../queries';
import type { MemberRow } from '../../types';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Group, Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { Switch } from '../../ui/Switch';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { TimeField } from '../../ui/TimeField';

const t = copy.settings;
type Notify = MemberRow['notify'];

/** What Pact may tell you about. Kept now; the messages themselves start with M4. */
export function SettingsNotify() {
  const p = useTheme();
  const router = useRouter();
  const me = useMe(), couple = useCouple();
  const save = useApiMutation<unknown, { reminderTime?: string; notify?: Notify }>('updateMe');
  const member = me.data?.member;
  if (!member || !couple.data) {
    return me.isError || couple.isError ? <LoadFailed onRetry={() => { void me.refetch(); void couple.refetch(); }} /> : <Loading />;
  }
  // What is being saved shows at once, and goes back by itself if it can't be.
  const going = save.isPending ? save.variables : {};
  const notify = going.notify ?? member.notify;
  const reminder = going.reminderTime ?? member.reminder_time.slice(0, 5);
  const partner = couple.data.partner?.display_name ?? copy.partnerStart;
  const kinds: [keyof Notify, string][] = [['habits', t.aboutHabits(partner)], ['checkins', t.aboutCheckins(partner)], ['favours', t.aboutFavours], ['weeks', t.aboutWeeks]];
  return (
    <Screen title={t.title} onBack={() => router.back()}>
      <Text variant="display" accessibilityRole="header">{t.notifications}</Text>
      {save.error && <Problem message={errorMessage(save.error)} />}
      <View style={[styles.card, { backgroundColor: p.surface }]}>
        <TimeField label={t.reminder} detail={t.reminderLine} value={reminder} onChange={(reminderTime) => { if (reminderTime !== reminder) save.mutate({ reminderTime }); }} />
      </View>
      <Text variant="heading" accessibilityRole="header">{t.fromYouTwo}</Text>
      <Group>
        {kinds.map(([key, label]) => (
          <Row key={key} label={label}
            end={<Switch label={label} value={notify[key]} disabled={save.isPending} onChange={(on) => save.mutate({ notify: { ...notify, [key]: on } })} />} />
        ))}
      </Group>
      <Text variant="small" tone="muted">{t.quiet}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({ card: { borderRadius: radius.card, ...curve, padding: spacing.lg } });
