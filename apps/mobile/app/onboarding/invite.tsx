import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Share, StyleSheet, Text } from 'react-native';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import { useApiMutation, useCouple } from '../../src/queries';
import { Button, Screen, colors, styles } from '../../src/ui';

const t = copy.invite;
type Invite = { code: string; url: string; expiresAt: string };

/** Shows the couple's invite code, shares the link, and waits (polling every 5 s) for the partner. */
export default function InviteScreen() {
  const router = useRouter();
  const couple = useCouple({ refetchInterval: 5000 });
  const create = useApiMutation<Invite, Record<string, never>>('createInvite');
  const started = useRef(false);
  const { mutate } = create;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate({});
  }, [mutate]);

  const hasPartner = !!couple.data?.partner;
  useEffect(() => {
    if (hasPartner) router.replace('/' as never);
  }, [hasPartner, router]);

  const invite = create.data;
  return (
    <Screen>
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.body}>{t.body}</Text>
      {invite ? (
        <>
          <Text style={styles.label}>{t.codeLabel}</Text>
          <Text accessibilityRole="header" selectable style={s.code}>{invite.code}</Text>
          <Button title={t.share} onPress={() => Share.share({ message: t.shareMessage(invite.url) }).catch(() => {})} />
        </>
      ) : create.error ? (
        <>
          <Text style={styles.error}>{errorMessage(create.error)}</Text>
          <Button title={copy.errors.retry} onPress={() => mutate({})} />
        </>
      ) : (
        <Text style={styles.body}>{t.creating}</Text>
      )}
      <Text style={styles.body}>{t.waiting}</Text>
      <Button variant="link" title={t.haveCode} onPress={() => router.replace('/onboarding/join' as never)} />
    </Screen>
  );
}

const s = StyleSheet.create({
  code: { fontSize: 36, fontWeight: '700', letterSpacing: 4, color: colors.text },
});
