import type { Outcome, SettlementResult } from '@pact/core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SETTLE_POLL_MS } from '../../src/clock';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import { useApiMutation, useCouple, useForfeitItems, useMe, usePact, useWeekResults } from '../../src/queries';
import { outcomeText } from '../../src/settleText';
import { Button, Loading, Screen, colors, styles } from '../../src/ui';

const t = copy.settle;
type ConfirmResult = { finalized: boolean; preview: SettlementResult };
type Line = { userId: string; outcome: Outcome; forfeitItemId: string | null };

/** Settle-up: press "Settle up", then step through each partner's outcome. */
export default function Settle() {
  const router = useRouter();
  const { pactId } = useLocalSearchParams<{ pactId: string }>();
  const me = useMe();
  const couple = useCouple();
  const forfeits = useForfeitItems();
  const [preview, setPreview] = useState<SettlementResult | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [revealed, setRevealed] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const pactQ = usePact(pactId, {
    refetchInterval: (p) => (confirmed && p && p.status !== 'settled' ? SETTLE_POLL_MS : false),
  });
  const results = useWeekResults(pactId);
  const confirm = useApiMutation<ConfirmResult, { pactId: string }>('confirmSettle');

  if (pactQ.isError || couple.isError || me.isError || results.isError || forfeits.isError) {
    return (
      <Screen>
        <Text style={styles.error}>{copy.errors.loadFailed}</Text>
        <Button title={copy.errors.retry} onPress={() => {
          void pactQ.refetch(); void couple.refetch(); void me.refetch(); void results.refetch(); void forfeits.refetch();
        }} />
      </Screen>
    );
  }
  const pact = pactQ.data;
  if (!pact || !couple.data || !me.data || !results.data || !forfeits.data) return <Loading label={copy.loading} />;

  const userId = me.data.userId;
  const partner = couple.data.partner;
  const partnerName = partner?.display_name ?? '';
  const nameOf = (id: string) => (id === userId ? t.you : partnerName);
  const members = couple.data.members;
  const rescuerName = (rescuedId: string) =>
    members.find((m) => m.user_id !== rescuedId)?.display_name ?? '';
  const titleOf = (id: string | null) => forfeits.data.find((f) => f.id === id)?.title;

  const settled = pact.status === 'settled';
  let lines: Line[] = [];
  let stamp = false;
  if (settled && results.data.length > 0) {
    lines = results.data.map((r) => ({ userId: r.user_id, outcome: r.outcome, forfeitItemId: r.forfeit_item_id }));
    stamp = !!pact.stamp;
  } else if (preview) {
    lines = Object.entries(preview.results).map(([id, r]) => ({ userId: id, outcome: r.outcome, forfeitItemId: r.forfeitItemId }));
    stamp = preview.stamp;
  }
  // You first, then your partner.
  lines.sort((a, b) => Number(b.userId === userId) - Number(a.userId === userId));

  const waiting = !settled && (confirmed || pact.settle_confirmed_by.includes(userId));
  const shown = settled ? lines.length : revealed;

  function press() {
    setError(null);
    confirm.mutate({ pactId }, {
      onSuccess: (r) => {
        setPreview(r.preview);
        setConfirmed(true);
        setRevealed(1);
      },
      onError: (e) => setError(errorMessage(e)),
    });
  }

  return (
    <Screen>
      <Text style={styles.title}>{t.title}</Text>
      {lines.length === 0 && !waiting && <Text style={styles.body}>{t.body}</Text>}
      {lines.slice(0, shown).map((l) => (
        <View key={l.userId} style={s.card}>
          <Text style={styles.label}>{nameOf(l.userId)}</Text>
          <Text style={s.outcome}>
            {outcomeText(l.outcome, titleOf(l.forfeitItemId), rescuerName(l.userId))}
          </Text>
        </View>
      ))}
      {lines.length > 0 && !settled && shown < lines.length && <Button title={t.next} onPress={() => setRevealed((n) => n + 1)} />}
      {lines.length > 0 && shown >= lines.length && stamp && <Text style={s.stamp}>{t.stamp}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}
      {settled ? (
        <Button title={t.done} onPress={() => router.replace('/(tabs)/week' as never)} />
      ) : waiting ? (
        <Button title={t.waiting(partnerName)} onPress={() => {}} disabled />
      ) : (
        <Button title={confirm.isPending ? t.confirming : t.confirm} onPress={press} disabled={confirm.isPending} />
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16, gap: 4 },
  outcome: { fontSize: 22, fontWeight: '700', color: colors.text },
  stamp: { fontSize: 20, fontWeight: '700', color: colors.primary, textAlign: 'center' },
});
