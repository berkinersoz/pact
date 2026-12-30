import { localDate, setupWeekOptions } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import { useApiMutation, useCouple, usePactWeekStarts } from '../../src/queries';
import { Button, Loading, Screen, colors, styles } from '../../src/ui';

const t = copy.dream;
const MIN_STAMPS = 4;
const MAX_STAMPS = 8;
const DEFAULT_STAMPS = 6;
const MAX_TITLE = 60;

/** Name the Dream and how many of the 8 weekly stamps earn it, then start the season. */
export default function NewDream() {
  const router = useRouter();
  const couple = useCouple();
  const existing = usePactWeekStarts();
  const start = useApiMutation<{ seasonId: string }, { dreamTitle: string; stampsNeeded: number; firstWeekStart: string }>(
    'startSeason',
  );
  const [title, setTitle] = useState('');
  const [stamps, setStamps] = useState(DEFAULT_STAMPS);

  if (couple.isError || existing.isError) {
    return (
      <Screen>
        <Text style={styles.error}>{copy.errors.loadFailed}</Text>
        <Button title={copy.errors.retry} onPress={() => { void couple.refetch(); void existing.refetch(); }} />
      </Screen>
    );
  }
  if (!couple.data || !existing.data) return <Loading label={copy.loading} />;

  const { timezone, settle_weekday } = couple.data.couple;
  const firstWeekStart = setupWeekOptions(localDate(new Date(), timezone), settle_weekday, existing.data)[0];
  const cleanTitle = title.trim();
  const ok = cleanTitle.length >= 1 && cleanTitle.length <= MAX_TITLE && !!firstWeekStart;

  function submit() {
    if (!ok || !firstWeekStart || start.isPending) return;
    start.mutate(
      { dreamTitle: cleanTitle, stampsNeeded: stamps, firstWeekStart },
      { onSuccess: () => router.replace('/' as never) },
    );
  }

  return (
    <Screen>
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.body}>{t.body}</Text>
      <Text style={styles.label}>{t.titleLabel}</Text>
      <TextInput accessibilityLabel={t.titleLabel} style={styles.input} value={title} onChangeText={setTitle}
        placeholder={t.titlePlaceholder} maxLength={MAX_TITLE} />
      <Text style={styles.label}>{t.stampsLabel}</Text>
      <View style={s.stepper}>
        <Button title={t.stepLessGlyph} accessibilityLabel={t.stampsLess} onPress={() => setStamps((n) => Math.max(MIN_STAMPS, n - 1))} disabled={stamps <= MIN_STAMPS} />
        <Text accessibilityLabel={t.stampsValue} style={s.value}>{stamps}</Text>
        <Button title={t.stepMoreGlyph} accessibilityLabel={t.stampsMore} onPress={() => setStamps((n) => Math.min(MAX_STAMPS, n + 1))} disabled={stamps >= MAX_STAMPS} />
      </View>
      {firstWeekStart && <Text style={styles.body}>{t.firstWeek(firstWeekStart)}</Text>}
      {start.error && <Text style={styles.error}>{errorMessage(start.error)}</Text>}
      <Button title={start.isPending ? t.starting : t.start} onPress={submit} disabled={!ok || start.isPending} />
    </Screen>
  );
}

const s = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  value: { fontSize: 28, fontWeight: '700', color: colors.text, minWidth: 32, textAlign: 'center' },
});
