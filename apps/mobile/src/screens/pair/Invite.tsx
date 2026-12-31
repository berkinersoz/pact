import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { showInviteCode } from '../../invite';
import { useApiMutation, useCouple } from '../../queries';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { HalfRing } from '../../ui/WeekRing';

const t = copy.invite;
type InviteCode = { code: string; url: string; expiresAt: string };

/** Your code to share. It keeps looking for the partner; the root layout moves on when they join. */
export function Invite() {
  const p = useTheme();
  const router = useRouter();
  useCouple({ refetchInterval: 5000 });
  const { mutate, data: invite, error } = useApiMutation<InviteCode, Record<string, never>>('createInvite');
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate({});
  }, [mutate]);

  const fromTabs = router.canGoBack();
  const days = invite ? Math.ceil((Date.parse(invite.expiresAt) - Date.now()) / 86_400_000) : 0;
  return (
    <Screen title={t.title} onBack={fromTabs ? () => router.back() : undefined}
      footer={
        <>
          <Button label={t.share} kind="primary" disabled={!invite}
            onPress={() => { if (invite) Share.share({ message: t.shareMessage(invite.url) }).catch(() => {}); }} />
          {!fromTabs && <Button label={t.alone} kind="light" onPress={() => router.dismissTo('/(tabs)/today' as never)} />}
        </>
      }>
      <View style={styles.ring}>
        <HalfRing you partner={false} size={200}><Face who="you" size={100} /></HalfRing>
      </View>
      <Text variant="display" accessibilityRole="header" style={styles.middle}>{t.heading}</Text>
      {invite ? (
        <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.line }]}>
          <Text variant="display" selectable accessibilityLabel={t.spoken(invite.code)} style={styles.middle}>{showInviteCode(invite.code)}</Text>
          <Text variant="small" tone="muted" style={styles.middle}>{t.lasts(days)}</Text>
        </View>
      ) : error ? (
        <>
          <Problem message={errorMessage(error)} />
          <Button label={copy.errors.retry} kind="light" onPress={() => mutate({})} />
        </>
      ) : (
        <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.line }]}>
          <Text variant="body" tone="muted" style={styles.middle}>{t.creating}</Text>
        </View>
      )}
      <View style={styles.ring}><Button label={t.haveCode} kind="pill" onPress={() => router.push('/onboarding/join' as never)} /></View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center' },
  middle: { textAlign: 'center' },
  card: { minHeight: 100, justifyContent: 'center', borderWidth: 1, borderRadius: radius.card, ...curve, padding: spacing.lg, gap: spacing.xs },
});
