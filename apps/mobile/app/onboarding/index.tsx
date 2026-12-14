import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, TextInput } from 'react-native';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import { useApiMutation } from '../../src/queries';
import { SchedulePicker, type Schedule } from '../../src/SchedulePicker';
import { Button, styles } from '../../src/ui';

const t = copy.onboarding;
const DEFAULT: Schedule = { weekday: 0, time: '18:00' };

function validTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Name, time zone and settle-up day/time, then create the couple and go to its invite. */
export default function Onboarding() {
  const router = useRouter();
  const create = useApiMutation<{ coupleId: string }, { displayName: string; timezone: string; schedule: Schedule }>(
    'createCouple',
  );
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [schedule, setSchedule] = useState<Schedule>(DEFAULT);

  const cleanName = name.trim();
  const cleanZone = timezone.trim();
  const ok = cleanName.length > 0 && validTimeZone(cleanZone);

  function submit() {
    if (!ok || create.isPending) return;
    create.mutate(
      { displayName: cleanName, timezone: cleanZone, schedule },
      { onSuccess: () => router.replace('/onboarding/invite' as never) },
    );
  }

  return (
    <ScrollView contentContainerStyle={[styles.screen, { flexGrow: 1 }]} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.label}>{t.nameLabel}</Text>
      <TextInput accessibilityLabel={t.nameLabel} style={styles.input} value={name} onChangeText={setName}
        placeholder={t.namePlaceholder} maxLength={30} autoComplete="given-name" />
      <Text style={styles.label}>{t.timezoneLabel}</Text>
      <TextInput accessibilityLabel={t.timezoneLabel} style={styles.input} value={timezone} onChangeText={setTimezone}
        autoCapitalize="none" autoCorrect={false} />
      <Text style={styles.label}>{t.settleQuestion}</Text>
      <SchedulePicker value={schedule} onChange={setSchedule} />
      {create.error && <Text style={styles.error}>{errorMessage(create.error)}</Text>}
      <Button title={create.isPending ? t.creating : t.create} onPress={submit} disabled={!ok || create.isPending} />
      <Button variant="link" title={t.haveCode} onPress={() => router.replace('/onboarding/join' as never)} />
    </ScrollView>
  );
}
