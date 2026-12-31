import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { sayDay, sayWeek } from '../../dates';
import { arrival, nextStep, receipts, type DreamStage } from '../../dreamView';
import { Button } from '../../ui/Button';
import { Seal, unread } from '../../ui/Seal';
import { StepReceipt } from '../../ui/StepReceipt';
import { Text } from '../../ui/Text';
import { curve, radius, screenMargin, spacing, useTheme } from '../../ui/theme';
import { useAnnounce } from '../../ui/useAnnounce';
import type { DreamWorld } from '../../useDreamWorld';
import { Asking } from './Asking';
import { HowItWorks } from './HowItWorks';
import { dreamNumber } from './number';
import { Scene } from './Scene';
import { ToTakeStep } from './ToTakeStep';

const t = copy.dream;

export function OnTheWay({ world, stage }: { world: DreamWorld; stage: Extract<DreamStage, { kind: 'active' }> }) {
  const router = useRouter();
  const { dream, taken, offer } = stage;
  const partner = world.partner?.display_name ?? copy.partner;
  const [chosen, setChosen] = useState<number | null>(null);
  const took = receipts(world, dream.id, world.userId);
  const arrives = (steps: number) => sayDay(arrival(world.couple, world.weeks, { steps, taken, started_on: stage.dream.started_on }, world.today), world.today);
  const note = (n: number) => {
    const receipt = took.find((r) => r.step === n);
    if (receipt) return sayWeek(receipt.weekStart, world.today);
    return n <= taken ? t.stepDone : n === taken + 1 ? t.stepNow : t.stepLater(arrives(n));
  };
  return (
    <>
      <Scene dream={dream} taken={taken} number={dreamNumber(world.dreams, dream)} onStep={(n) => setChosen(n === chosen ? null : n)}>
        <View style={styles.line}>
          <Text variant="heading" accessibilityRole="header">{t.progressShort(taken, dream.steps)}</Text>
          <Text variant="small" tone="muted">{t.arrives(arrives(dream.steps))}</Text>
        </View>
        <View style={styles.seals} {...unread}>
          {Array.from({ length: dream.steps }, (_, i) => <Seal key={i} size={24} fill={i < taken ? 'you' : i === taken ? 'next' : 'ahead'} />)}
        </View>
        {chosen !== null && <StepNote step={chosen} words={note(chosen)} />}
        {offer && offer.from_user === world.userId && <Text variant="small" tone="muted">{t.youSuggested(offer.steps, partner)}</Text>}
      </Scene>
      <View style={styles.rest}>
        {offer && offer.from_user !== world.userId && (
          <View style={styles.margins}><Asking words={t.suggests(partner, offer.steps)} onPress={() => router.push('/dream/answer' as never)} /></View>
        )}
        <View style={[styles.margins, styles.part]}>
          <View style={styles.line}>
            <Text variant="heading" accessibilityRole="header">{t.toTake(taken + 1)}</Text>
            <Button label={t.changeHabits} kind="pill" onPress={() => router.push('/dream/counting' as never)} />
          </View>
          <ToTakeStep {...nextStep(world, world.userId, world.today)} name={partner} />
        </View>
        {took.length > 0 && (
          <View style={styles.part}>
            <Text variant="heading" accessibilityRole="header" style={styles.margins}>{t.took}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.receipts}>
              {took.map((r, i) => (
                <StepReceipt key={r.step} step={r.step} dates={sayWeek(r.weekStart, world.today)} you={r.you} partner={{ name: partner, count: r.partner }}
                  best={r.best} tilt={i % 2 ? 'right' : 'left'} />
              ))}
            </ScrollView>
          </View>
        )}
        <View style={styles.margins}><HowItWorks partner={partner} weekday={world.couple.settle_weekday} /></View>
      </View>
    </>
  );
}

function StepNote({ step, words }: { step: number; words: string }) {
  const p = useTheme();
  useAnnounce(`${t.step(step)}. ${words}`);
  return (
    <View testID="step-note" style={[styles.note, { backgroundColor: p.youSoft }]}>
      <Text variant="item">{t.step(step)}</Text>
      <Text variant="small">{words}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  seals: { flexDirection: 'row', justifyContent: 'space-between' },
  note: { borderRadius: radius.pill, ...curve, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  rest: { gap: spacing.xxxl, paddingTop: spacing.md },
  margins: { paddingHorizontal: screenMargin },
  part: { gap: spacing.md },
  receipts: { paddingHorizontal: screenMargin, paddingVertical: spacing.sm, gap: spacing.md },
});
