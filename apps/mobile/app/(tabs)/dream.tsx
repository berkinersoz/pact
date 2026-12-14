import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { copy } from '../../src/copy';
import { useSeason, useSeasonStamps } from '../../src/queries';
import { Button, Loading, colors, styles } from '../../src/ui';

const t = copy.dreamTab;
const SLOTS = 8;

/** The Dream: 8 slots, one filled per stamp, and what happens when the season ends. */
export default function Dream() {
  const router = useRouter();
  const season = useSeason();
  const stampsQ = useSeasonStamps(season.data?.id);

  if (season.isError || stampsQ.isError) {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>{t.title}</Text>
        <Text style={styles.error}>{copy.errors.loadFailed}</Text>
        <Button title={copy.errors.retry} onPress={() => { void season.refetch(); void stampsQ.refetch(); }} />
      </View>
    );
  }
  if (season.isPending) return <Loading label={copy.loading} />;
  const startNew = <Button title={t.startNew} onPress={() => router.push('/dream/new' as never)} />;
  const sn = season.data;
  if (!sn) {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>{t.title}</Text>
        <Text style={styles.body}>{t.none}</Text>
        {startNew}
      </View>
    );
  }
  if (stampsQ.data === undefined) return <Loading label={copy.loading} />;

  const stamps = stampsQ.data;
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{t.title}</Text>
      <Text style={s.dream}>{sn.dream_title}</Text>
      <View style={s.slots}>
        {Array.from({ length: SLOTS }, (_, i) => (
          <View
            key={i}
            accessibilityLabel={i < stamps ? t.slotStamped(i + 1) : t.slotEmpty(i + 1)}
            style={[s.slot, i < stamps && s.filled]}
          />
        ))}
      </View>
      <Text style={styles.label}>{t.progress(stamps, sn.stamps_needed)}</Text>
      {sn.status === 'earned' && <Text style={s.earned}>{t.earned(sn.dream_title)}</Text>}
      {sn.status === 'missed' && <Text style={styles.body}>{t.missed}</Text>}
      {sn.status !== 'active' && startNew}
    </View>
  );
}

const s = StyleSheet.create({
  dream: { fontSize: 22, fontWeight: '600', color: colors.text },
  slots: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: colors.border },
  filled: { backgroundColor: colors.primary, borderColor: colors.primary },
  earned: { fontSize: 20, fontWeight: '700', color: colors.primary },
});
