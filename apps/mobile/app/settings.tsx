import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { copy } from '../src/copy';
import { DEMO_PASSWORD, demoPartnerOf, isDemo } from '../src/demo';
import { errorMessage } from '../src/errors';
import { useApiMutation, useCouple, useMe } from '../src/queries';
import { SchedulePicker, type Schedule } from '../src/SchedulePicker';
import { supabase } from '../src/supabase';
import { Button, Loading, styles } from '../src/ui';

const t = copy.settings;

/** Change the settle-up day and time; delete the account. */
export default function Settings() {
  const router = useRouter();
  const couple = useCouple();
  const save = useApiMutation<unknown, Schedule>('setSettleSchedule');
  const remove = useApiMutation<unknown, Record<string, never>>('deleteAccount');
  const [edited, setEdited] = useState<Schedule | null>(null);
  const [confirming, setConfirming] = useState(false);
  const me = useMe();
  const queryClient = useQueryClient();
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState(false);
  const demoOther = isDemo() ? demoPartnerOf(me.data?.email) : null;

  async function switchDemo(other: { email: string }) {
    setSwitching(true);
    setSwitchError(false);
    await supabase.auth.signOut();
    const { error } = await supabase.auth.signInWithPassword({ email: other.email, password: DEMO_PASSWORD });
    queryClient.getMutationCache().clear();
    await queryClient.resetQueries();
    setSwitching(false);
    if (error) setSwitchError(true);
    else router.replace('/' as never);
  }

  if (!couple.data) return <Loading label={copy.loading} />;
  const saved = couple.data.couple;
  const value: Schedule = edited ?? { weekday: saved.settle_weekday, time: saved.settle_time.slice(0, 5) };

  function deleteAccount() {
    remove.mutate({}, {
      onSuccess: async () => {
        // Even if sign-out fails the account is gone: the next request is refused and sign-in follows.
        await supabase.auth.signOut().catch(() => {});
        router.replace('/sign-in' as never);
      },
    });
  }

  return (
    <ScrollView contentContainerStyle={[styles.screen, { flexGrow: 1 }]}>
      <Button variant="link" title={t.back} onPress={() => router.back()} />
      <Text style={styles.title}>{t.title}</Text>

      <Text style={styles.label}>{t.scheduleHeading}</Text>
      <SchedulePicker value={value} onChange={(v) => { setEdited(v); save.reset(); }} />
      <Text style={styles.body}>{t.scheduleNote}</Text>
      {save.error && <Text style={styles.error}>{errorMessage(save.error)}</Text>}
      {save.isSuccess && <Text style={styles.body}>{t.saved}</Text>}
      <Button title={save.isPending ? t.saving : t.save} onPress={() => save.mutate(value)} disabled={save.isPending || !edited} />

      {demoOther && (
        <>
          {switchError && <Text style={styles.error}>{copy.demo.error}</Text>}
          <Button
            title={switching ? copy.demo.switching : copy.demo.switchTo(demoOther.name)}
            onPress={() => switchDemo(demoOther)}
            disabled={switching}
          />
        </>
      )}

      <Text style={[styles.label, { marginTop: 24 }]}>{t.accountHeading}</Text>
      {confirming ? (
        <>
          <Text style={styles.label}>{t.deleteConfirmTitle}</Text>
          <Text style={styles.body}>{t.deleteConfirmBody}</Text>
          {remove.error && <Text style={styles.error}>{errorMessage(remove.error)}</Text>}
          <Button title={remove.isPending ? t.deleting : t.deleteConfirm} onPress={deleteAccount} disabled={remove.isPending} />
          <Button variant="link" title={t.deleteCancel} onPress={() => { setConfirming(false); remove.reset(); }} disabled={remove.isPending} />
        </>
      ) : (
        <Button variant="link" title={t.deleteAccount} onPress={() => setConfirming(true)} />
      )}
    </ScrollView>
  );
}
