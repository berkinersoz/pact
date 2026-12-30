import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, TextInput } from 'react-native';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import { clearPendingInvite, normalizeInviteCode } from '../../src/invite';
import { queryKeys, useApiMutation, useCouple, useMe } from '../../src/queries';
import { Button, Screen, styles } from '../../src/ui';

const t = copy.join;
/** Errors that retrying the same code can never fix (everything except a connection or server hiccup). */
const TRANSIENT = new Set(['network', 'internal', 'unauthenticated']);

/** Enter (or arrive with) an invite code and your name, then join your partner's couple. */
export default function Join() {
  const params = useLocalSearchParams<{ code?: string }>();
  const router = useRouter();
  const client = useQueryClient();
  const me = useMe();
  const couple = useCouple();
  const accept = useApiMutation<{ coupleId: string }, { code: string; displayName: string }>('acceptInvite');
  const [code, setCode] = useState(() => normalizeInviteCode(String(params.code ?? '')));
  const [name, setName] = useState<string | null>(null);

  const shownName = name ?? me.data?.member?.display_name ?? '';
  const cleanName = shownName.trim();
  const cleanCode = normalizeInviteCode(code);
  const ok = cleanName.length > 0 && cleanCode.length > 0;
  const solo = !!couple.data && !couple.data.partner;

  async function forgetInvite() {
    await clearPendingInvite();
    await client.invalidateQueries({ queryKey: queryKeys.pendingInvite });
  }

  function submit() {
    if (!ok || accept.isPending) return;
    accept.mutate(
      { code: cleanCode, displayName: cleanName },
      {
        onSuccess: async () => {
          await forgetInvite();
          router.replace('/' as never);
        },
        // A code that can never work must not keep pulling the user back here.
        onError: (e) => {
          if (!TRANSIENT.has(e.code)) void forgetInvite();
        },
      },
    );
  }

  return (
    <Screen>
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.label}>{t.codeLabel}</Text>
      <TextInput accessibilityLabel={t.codeLabel} style={styles.input} value={code}
        onChangeText={(v) => setCode(normalizeInviteCode(v))} placeholder={t.codePlaceholder}
        autoCapitalize="characters" autoCorrect={false} maxLength={32} />
      <Text style={styles.label}>{t.nameLabel}</Text>
      <TextInput accessibilityLabel={t.nameLabel} style={styles.input} value={shownName} onChangeText={setName}
        maxLength={30} autoComplete="given-name" />
      {accept.error && <Text style={styles.error}>{accept.error.code === 'not_found' ? t.codeNotFound : errorMessage(accept.error)}</Text>}
      <Button title={accept.isPending ? t.joining : t.submit} onPress={submit} disabled={!ok || accept.isPending} />
      <Button variant="link" title={solo ? t.backToInvite : t.backToCreate}
        onPress={() => router.replace((solo ? '/onboarding/invite' : '/onboarding') as never)} />
    </Screen>
  );
}
