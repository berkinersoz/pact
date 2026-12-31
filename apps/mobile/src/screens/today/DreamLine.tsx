import { localDate } from '@pact/core';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { dreamStage, nextStep, weekOf, type DreamStage, type Progress } from '../../dreamView';
import { partnerName } from '../../habitView';
import { usePicture } from '../../picture';
import { weekdayOf } from '../../schedule';
import { DreamCard } from '../../ui/DreamCard';
import { Icon } from '../../ui/Icon';
import { InviteCard } from '../../ui/InviteCard';
import { Pair } from '../../ui/Pair';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import type { HabitWorld } from '../../useHabitWorld';

const t = copy.today, d = copy.dream;

/** The Dream and what brings its next step, or what stands in its place. */
export function DreamLine({ world }: { world: HabitWorld }) {
  const router = useRouter();
  if (!world.partner) return <InviteCard onPress={() => router.push('/onboarding/invite' as never)} />;
  const stage = dreamStage(world, world.userId);
  return stage.kind === 'none' ? <Choose onPress={() => router.push('/dream/new' as never)} /> : <OnTheWay world={world} stage={stage} />;
}

function Choose({ onPress }: { onPress: () => void }) {
  const p = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={d.choose} accessibilityHint={t.where} onPress={onPress}
      style={({ pressed }) => [styles.choose, { borderColor: p.muted }, pressed && styles.pressed]}>
      <Pair size={42} alone={false} />
      <View style={styles.words}>
        <Text variant="heading">{t.where}</Text>
        <Text variant="body">{d.choose}</Text>
      </View>
      <Icon name="next" size={18} color={p.ink} />
    </Pressable>
  );
}

/** Before, in bold, after. */
type Line = readonly [string, string, string];

/** What is left before both of you take the next step this week. */
function stepLine(world: HabitWorld, step: number, name: string): Line {
  const { you, partner } = nextStep(world, world.userId, world.today);
  if (you.length === 0) return [t.noneCounts, '', ''];
  const kept = (habits: Progress[]) => habits.length > 0 && habits.every((h) => h.count >= h.target);
  const left = [you, partner].filter((habits) => !kept(habits)).length;
  if (left > 0) return [left === 2 ? t.twoWeeks : t.oneWeek, t.step(step), t.toward(name)];
  const week = weekOf(world.weeks, world.today)!; // kept only with check-ins, and those have their week
  const day = weekdayOf(localDate(new Date(week.settle_opens_at), world.couple.timezone));
  const bold = t.step(step);
  return ['', bold.charAt(0).toUpperCase() + bold.slice(1), t.yours(copy.schedule.weekdays[day]!.name)];
}

function OnTheWay({ world, stage }: { world: HabitWorld; stage: Exclude<DreamStage, { kind: 'none' }> }) {
  const router = useRouter();
  const partner = partnerName(world);
  const row = stage.kind === 'active' || stage.kind === 'saved' ? stage.dream : stage.offer;
  const taken = stage.kind === 'active' ? stage.taken : 0;
  const line: Line = stage.kind === 'active' ? stepLine(world, taken + 1, row.name)
    : [{ saved: d.saved, waiting: d.waiting(partner), asked: d.asks(partner), reply: d.idea(partner) }[stage.kind], '', ''];
  return (
    <DreamCard label={`${row.name}, ${line.join('')}`} steps={row.steps} taken={taken} picture={usePicture(row)}
      line={
        <>
          {stage.kind !== 'active' && <Text variant="item" tone="onDark">{row.name}</Text>}
          <Text variant="body" tone="onDark">{line[0]}<Text variant="bodyStrong" tone="onDark">{line[1]}</Text>{line[2]}</Text>
        </>
      }
      onPress={() => router.navigate('/(tabs)/dream' as never)} />
  );
}

const styles = StyleSheet.create({
  choose: {
    minHeight: 128, flexDirection: 'row', alignItems: 'center', gap: spacing.lg,
    borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.card, ...curve, padding: spacing.xl,
  },
  words: { flex: 1, gap: spacing.xs },
  pressed: { opacity: 0.6 },
});
