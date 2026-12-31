import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { cityOf } from '../../dates';
import { errorMessage } from '../../errors';
import { useApiMutation } from '../../queries';
import { supabase } from '../../supabase';
import { Button } from '../../ui/Button';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { spacing } from '../../ui/theme';
import { TimeField } from '../../ui/TimeField';
import { WeekdayPicker } from '../../ui/WeekdayPicker';

const t = copy.aboutYou;
export const NAME_MAX = 30;

/** Your name and when you two settle up. The root layout moves on to the invite once the couple exists. */
export function AboutYou() {
  const create = useApiMutation<unknown, { displayName: string; timezone: string; schedule: { weekday: number; time: string } }>('createCouple');
  const [name, setName] = useState('');
  const [weekday, setWeekday] = useState(0);
  const [time, setTime] = useState('18:00');
  const [timezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  const clean = name.trim();
  const go = () => {
    if (clean && !create.isPending) create.mutate({ displayName: clean, timezone, schedule: { weekday, time } });
  };
  return (
    <Screen title={t.title} onBack={() => { supabase.auth.signOut().catch(() => {}); }}
      footer={<Button label={t.go} kind="primary" loading={create.isPending} disabled={!clean} onPress={go} />}>
      <Text variant="display" accessibilityRole="header">{t.nameQuestion}</Text>
      <TextField label={t.nameLabel} value={name} onChange={setName} placeholder={t.namePlaceholder} maxLength={NAME_MAX}
        input={{ autoComplete: 'given-name', textContentType: 'givenName', returnKeyType: 'done' }} />
      <View style={styles.when}>
        <Text variant="display" accessibilityRole="header">{t.whenQuestion}</Text>
        <Text variant="body" tone="muted">{t.whenLine}</Text>
      </View>
      <WeekdayPicker value={weekday} onChange={setWeekday} />
      <TimeField label={copy.schedule.time} detail={copy.schedule.zone(cityOf(timezone))} value={time} step={15} onChange={setTime} />
      {create.error && <Problem message={errorMessage(create.error)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({ when: { gap: spacing.sm, paddingTop: spacing.lg } });
