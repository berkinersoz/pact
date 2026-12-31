import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { sayDay } from '../../dates';
import { arrival } from '../../dreamView';
import { usePicture } from '../../picture';
import type { DreamOfferRow } from '../../types';
import type { useAnswer } from '../../useAnswer';
import { Button } from '../../ui/Button';
import { DreamCard } from '../../ui/DreamCard';
import { Face } from '../../ui/Face';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { curve, radius, shadow, spacing, useTheme } from '../../ui/theme';
import type { DreamWorld } from '../../useDreamWorld';
import { Bubble } from '../../ui/Bubble';

const t = copy.dreamAnswer;
type AskProps = { world: DreamWorld; offer: DreamOfferRow; answer: ReturnType<typeof useAnswer>; notice?: string };

/** A Dream from your partner. */
export function Ask({ world, offer, answer, notice }: AskProps) {
  const p = useTheme();
  const router = useRouter();
  const picture = usePicture(offer);
  const partner = world.partner?.display_name ?? copy.partner;
  const counting = world.habits.filter((h) => h.user_id !== world.userId && h.counts_toward_dream && (h.status === 'active' || h.status === 'waiting')).map((h) => h.what);
  const arrives = sayDay(arrival(world.couple, world.weeks, { steps: offer.steps, taken: 0 }, world.today), world.today);
  return (
    <Screen title={copy.dream.asks(partner)} onClose={() => router.back()}
      footer={
        <>
          <Button label={t.yes} kind="primary" loading={answer.busy} onPress={answer.agree} />
          <Button label={t.suggest} kind="light" disabled={answer.busy} onPress={() => router.push('/dream/suggest' as never)} />
        </>
      }>
      {notice !== undefined && <Problem message={notice} />}
      {answer.problem !== null && <Problem message={answer.problem} />}
      <View style={[styles.card, { backgroundColor: p.surface, boxShadow: shadow(p) }]}>
        <DreamCard label={`${offer.name}, ${copy.dream.steps(offer.steps)}`} steps={offer.steps} taken={0} picture={picture}
          line={<Text variant="heading" tone="onDark">{offer.name}</Text>} />
        <View style={styles.from}>
          <Face who="partner" size={42} />
          <Text variant="body" tone="muted" style={styles.grow}>{counting.length > 0 ? t.counts(partner, counting) : copy.dreamNew.theyPick(partner)}</Text>
        </View>
      </View>
      {offer.note && <Bubble words={offer.note} />}
      <View style={[styles.steps, { backgroundColor: p.surface }]}>
        <Text variant="display">{copy.dream.steps(offer.steps)}</Text>
        <Text variant="small" tone="muted">{copy.dream.arrives(arrives)}</Text>
      </View>
      <Text variant="small" tone="muted" style={styles.middle}>{t.stepIs}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.sheet, ...curve, padding: spacing.sm, transform: [{ rotate: '-1.2deg' }] },
  from: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  grow: { flex: 1 },
  steps: { borderRadius: radius.card, ...curve, padding: spacing.lg, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  middle: { textAlign: 'center' },
});
