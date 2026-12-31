import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { sayLongDay } from '../../dates';
import { inSentence } from '../../habitDraft';
import { differences, termsOf } from '../../habitOffers';
import { promiseParts } from '../../habitSentence';
import { habitGrid, habitState, myHabits, nextWeekDay, openOffer, partnerName } from '../../habitView';
import { useHabitHistory } from '../../queries';
import type { HabitOfferRow, HabitRow } from '../../types';
import { Button } from '../../ui/Button';
import { Empty } from '../../ui/Empty';
import { Face } from '../../ui/Face';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Sentence } from '../../ui/Sentence';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { useRoomy } from '../../ui/useRoomy';
import { useHabitAnswer } from '../../useHabitAnswer';
import { useHabitWorld, type HabitWorld } from '../../useHabitWorld';
import { History } from './History';

const t = copy.habitDetail;

/** One of your habits: what you promised and how it has gone. */
export function HabitDetail({ id }: { id: string }) {
  const router = useRouter();
  const { world, failed, retry } = useHabitWorld();
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const habit = world.habits.find((h) => h.id === id && h.user_id === world.userId);
  if (!habit || habit.status === 'ended') {
    const back = () => router.back();
    return <Screen onClose={back}><Empty title={habit ? t.ended : t.gone} line={habit ? t.endedLine : t.goneLine} action={copy.habitDone.back} onAction={back} /></Screen>;
  }
  return <Detail world={world} habit={habit} />;
}

function Detail({ world, habit }: { world: HabitWorld; habit: HabitRow }) {
  const router = useRouter();
  const toEdit = () => router.push((theirs ? `/habit/answer?id=${habit.id}` : `/habit/edit?id=${habit.id}`) as never);
  const p = useTheme();
  const roomy = useRoomy();
  const name = partnerName(world);
  const state = habitState(habit, world);
  const offer = openOffer(world, habit.id);
  const theirs = offer !== null && offer.from_user !== world.userId;
  const now = myHabits(world).find((h) => h.id === habit.id);
  const began = habit.active_from !== null && habit.active_from <= world.today ? habit.active_from : null;
  const favour = world.partner && world.favours.find((f) => f.id === habit.favour_id);
  const box = [styles.card, { backgroundColor: p.surface, borderColor: p.line }];
  const line = state === 'waiting' ? copy.habit.waitingFor(name) : state === 'resting' ? copy.habit.resting : theirs ? copy.today.idea(name)
    : now?.waiting?.line ?? now?.half ?? null;
  return (
    <Screen middle={<View style={styles.face}><Face who="you" size={42} /></View>} onClose={() => router.back()}
      end={<Button kind="pill" label={t.edit} onPress={toEdit} />}>
      <View style={styles.words}>
        <Sentence parts={promiseParts(habit)} size="heading" />
        <Text variant="bodyStrong">{copy.habit.anyDays(habit.target)}</Text>
        {line !== null && <Text variant="small" tone="muted">{line}</Text>}
      </View>
      {habit.sealed && offer && !theirs && <Change world={world} habit={habit} offer={offer} />}
      {began && <Past key={began} world={world} habit={habit} began={began} count={now?.count ?? 0} target={now?.target ?? habit.target} box={box} roomy={roomy} />}
      {favour && (
        <View style={[...box, styles.row]}>
          <View style={styles.grow}>
            <Text variant="bodyStrong">{copy.habit.ifSlips}</Text>
            <Text variant="body" tone="muted">{favour.removed_by ? copy.errors.favour_not_active : copy.habit.gets(name, inSentence(favour.title))}</Text>
          </View>
          {favour.removed_by ? <Button kind="pill" label={copy.habit.change} a11yLabel={copy.habit.changeFavour} onPress={toEdit} />
            : <Button kind="pill" label={t.openJar} onPress={() => router.dismissTo('/(tabs)/jar' as never)} />}
        </View>
      )}
    </Screen>
  );
}

type PastProps = { world: HabitWorld; habit: HabitRow; began: string; count: number; target: number; box: object; roomy: boolean };

/** Every check-in since it began, this week, and the weeks before it. */
function Past({ world, habit, began, count, target, box, roomy }: PastProps) {
  const grid = habitGrid(world, began);
  const history = useHabitHistory(habit.id, grid[0]!.days[0]!);
  const h = history.data;
  if (!h) return history.isError ? <Problem message={copy.errors.network} /> : null;
  return (
    <>
      <View style={box}>
        <Text variant="bodyStrong">{t.total}</Text>
        <Text variant="body" tone="muted">{t.since(sayLongDay(began, world.today))}</Text>
        <Text variant="display">{String(h.total)}</Text>
        <History grid={grid} done={h.days} began={began} today={world.today} />
      </View>
      <View style={[box, styles.pair, { flexDirection: roomy ? 'row' : 'column' }]}>
        <Fact label={t.thisWeek} value={t.of(count, target)} />
        <Fact label={t.weeksKept} value={h.weeks === 0 ? t.firstWeek : t.of(h.kept, h.weeks)} />
      </View>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.fact}>
      <Text variant="smallStrong" style={styles.middle}>{label}</Text>
      <Text variant="heading" style={styles.middle}>{value}</Text>
    </View>
  );
}

/** Your new version, until your partner answers. What you both sealed holds until then. */
function Change({ world, habit, offer }: { world: HabitWorld; habit: HabitRow; offer: HabitOfferRow }) {
  const p = useTheme();
  const name = partnerName(world);
  const { problem, busy, send } = useHabitAnswer({ kind: 'change', habit, offer, mine: offer }, () => {});
  const now = termsOf(habit), next = termsOf(offer);
  const title = (id: string) => inSentence(world.favours.find((f) => f.id === id)?.title ?? '');
  const words = differences(now, next).map((part) => ({ target: copy.habit.timesX(next.target), cue: next.cue, favourId: copy.habit.gets(name, title(next.favourId)) })[part]);
  return (
    <View style={[styles.card, { backgroundColor: p.partnerSoft, borderColor: p.partnerSoft }]}>
      <Text variant="bodyStrong">{t.change(name)}</Text>
      {words.map((w) => <Text key={w} variant="body">{w}</Text>)}
      <Text variant="small">{t.changeLine(name, nextWeekDay(world))}</Text>
      {problem !== null && <Problem message={problem} />}
      <View style={styles.under}>
        <Button kind="pill" on="surface" label={t.keep} loading={busy} onPress={() => void send({ target: now.target, cue: now.cue, favour: { id: now.favourId } })} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  face: { alignSelf: 'flex-start' },
  words: { gap: spacing.md },
  card: { borderWidth: 1, borderRadius: radius.card, ...curve, padding: spacing.xl, gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: '50%' },
  pair: { gap: spacing.md },
  fact: { flex: 1, alignItems: 'center', gap: spacing.xs },
  middle: { textAlign: 'center' },
  under: { paddingTop: spacing.sm },
});
