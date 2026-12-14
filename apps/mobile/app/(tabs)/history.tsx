import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import { useApiMutation, useCouple, useForfeitItems, useHistory, useMe } from '../../src/queries';
import { outcomeText } from '../../src/settleText';
import { Button, Loading, colors, styles } from '../../src/ui';

const t = copy.history;

/** Settled weeks, newest first, with each partner's outcome. The receiver marks an owed forfeit served. */
export default function History() {
  const me = useMe();
  const couple = useCouple();
  const weeks = useHistory();
  const forfeits = useForfeitItems();
  const serve = useApiMutation<unknown, { pactId: string }>('serveForfeit');

  if (weeks.isError || me.isError || couple.isError || forfeits.isError) {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>{t.title}</Text>
        <Text style={styles.error}>{copy.errors.loadFailed}</Text>
        <Button title={copy.errors.retry} onPress={() => {
          void weeks.refetch(); void me.refetch(); void couple.refetch(); void forfeits.refetch();
        }} />
      </View>
    );
  }
  if (!weeks.data || !me.data || !couple.data || !forfeits.data) return <Loading label={copy.loading} />;

  const userId = me.data.userId;
  const partnerName = couple.data.partner?.display_name ?? '';
  const nameOf = (id: string) => (id === userId ? copy.settle.you : partnerName);

  const members = couple.data.members;
  const rescuerName = (rescuedId: string) =>
    members.find((m) => m.user_id !== rescuedId)?.display_name ?? '';

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{t.title}</Text>
      {weeks.data.length === 0 && <Text style={styles.body}>{t.empty}</Text>}
      {serve.error && <Text style={styles.error}>{errorMessage(serve.error)}</Text>}
      <ScrollView contentContainerStyle={s.list}>
        {weeks.data.map(({ pact, results }) => (
          <View key={pact.id} style={s.card}>
            <Text style={styles.label}>{t.week(pact.week_start)}</Text>
            {[...results].sort((a, b) => Number(b.user_id === userId) - Number(a.user_id === userId)).map((r) => (
              <View key={r.user_id} style={s.row}>
                <Text style={styles.body}>{nameOf(r.user_id)}</Text>
                <Text style={s.outcome}>
                  {outcomeText(r.outcome, forfeits.data.find((f) => f.id === r.forfeit_item_id)?.title, rescuerName(r.user_id))}
                </Text>
                {r.forfeit_status === 'served' && <Text style={styles.body}>{t.served}</Text>}
                {r.forfeit_status === 'owed' && r.user_id !== userId && (
                  <Button
                    title={serve.isPending ? t.serving : t.markServed}
                    disabled={serve.isPending}
                    onPress={() => serve.mutate({ pactId: pact.id })}
                  />
                )}
              </View>
            ))}
            {pact.stamp && <Text style={s.stamp}>{copy.settle.stamp}</Text>}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: 12, paddingBottom: 32 },
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 16, gap: 8 },
  row: { gap: 4 },
  outcome: { fontSize: 17, fontWeight: '600', color: colors.text },
  stamp: { fontSize: 14, fontWeight: '600', color: colors.primary },
});
