import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { useApiMutation, useCouple, useMe } from '../../queries';
import { supabase } from '../../supabase';
import { togetherSince } from '../../together';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Group, Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { spacing } from '../../ui/theme';
import { useToday } from '../../useToday';
import { NAME_MAX } from '../pair/AboutYou';

const t = copy.settings;

/** Who you are here, and the ways out. */
export function SettingsAccount() {
  const router = useRouter();
  const me = useMe(), couple = useCouple();
  const today = useToday(couple.data?.couple.timezone ?? 'UTC');
  const save = useApiMutation<unknown, { displayName: string }>('updateMe');
  const [name, setName] = useState<string | null>(null);
  const member = me.data?.member;
  if (!member || !couple.data) {
    return me.isError || couple.isError ? <LoadFailed onRetry={() => { void me.refetch(); void couple.refetch(); }} /> : <Loading />;
  }
  const partner = couple.data.partner;
  const typed = name ?? member.display_name;
  const clean = typed.trim();
  return (
    <Screen title={t.title} onBack={() => router.back()}>
      <Text variant="display" accessibilityRole="header">{t.account}</Text>
      <View style={styles.who}>
        <Face who="you" size={76} />
        <View style={styles.words}>
          <Text variant="heading">{member.display_name}</Text>
          {partner && <Text variant="small" tone="muted">{t.withSince(partner.display_name, togetherSince(couple.data, today)!)}</Text>}
        </View>
      </View>
      <TextField label={t.name} value={typed} onChange={(v) => { setName(v); save.reset(); }} maxLength={NAME_MAX} input={{ autoComplete: 'given-name', textContentType: 'givenName', returnKeyType: 'done' }} />
      {save.error && <Problem message={errorMessage(save.error)} />}
      {clean !== '' && clean !== member.display_name && (
        <Button label={t.saveName} kind="primary" loading={save.isPending} onPress={() => save.mutate({ displayName: clean }, { onSuccess: () => setName(null) })} />
      )}
      <Group>
        {me.data?.email && <Row label={t.email} value={me.data.email} />}
        <Row label={t.signOut} onPress={() => { supabase.auth.signOut().catch(() => {}); }} />
      </Group>
      <Group>
        {partner && <Row label={t.leave(partner.display_name)} tone="danger" onPress={() => router.push('/settings/leave' as never)} />}
        <Row label={t.remove} tone="danger" onPress={() => router.push('/settings/delete' as never)} />
      </Group>
    </Screen>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  words: { flex: 1, gap: spacing.xs },
});
