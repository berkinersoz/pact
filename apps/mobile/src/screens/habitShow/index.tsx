import { MONEY_WORDS } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { favourChoice, isAgreed } from '../../habitDraft';
import { habitName, partnerName, unshown } from '../../habitView';
import { useApiMutation, useHabitHistory } from '../../queries';
import type { FavourRow, HabitRow, MemberRow } from '../../types';
import { Button } from '../../ui/Button';
import { Empty } from '../../ui/Empty';
import { FavourPicker } from '../../ui/FavourPicker';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Pair } from '../../ui/Pair';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import type { HabitVersion } from '../../useHabitAnswer';
import { useHabitWorld, type HabitWorld } from '../../useHabitWorld';
import { useMounted } from '../../useMounted';

const t = copy.habitShow;

/** Your partner has joined: a favour for each habit you began alone, then they can seal their half. */
export function HabitShow() {
  const { world, failed, retry } = useHabitWorld();
  if (failed) return <LoadFailed onRetry={retry} />;
  return world ? <Show world={world} /> : <Loading />;
}

function Show({ world }: { world: HabitWorld }) {
  const router = useRouter();
  const mounted = useMounted();
  const name = partnerName(world);
  const habits = unshown(world);
  const agreed = world.favours.filter((f) => isAgreed(f.title, world.favours) && !f.removed_by).map((f) => f.title);
  /** What was picked here. The others begin with a different favour each. */
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [begin] = useState(() => Object.fromEntries(habits.map((h, i) => [h.id, agreed[i] ?? ''])));
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const send = useApiMutation<unknown, HabitVersion & { habitId: string; seenOfferId: null }>('sendHabitOffer');
  /** Sent, though the list may not know yet. */
  const [sent, setSent] = useState<string[]>([]);

  const close = () => router.back();
  const left = habits.filter((h) => !sent.includes(h.id));
  const favourOf = (h: HabitRow) => picked[h.id] ?? begin[h.id] ?? '';
  const ready = (h: HabitRow) => favourOf(h).trim() !== '' && !MONEY_WORDS.test(favourOf(h));
  const sendAll = async () => {
    setBusy(true);
    setProblem(null);
    let waiting = left.length;
    try {
      // One after the other: two of them may bring the same new favour.
      for (const h of left) {
        await send.mutateAsync({ habitId: h.id, seenOfferId: null, target: h.target, cue: h.cue, favour: favourChoice(favourOf(h), world.favours) });
        waiting -= 1;
        if (mounted.current) setSent((all) => [...all, h.id]);
      }
      if (mounted.current) close();
    } catch (e) {
      if (mounted.current) setProblem(waiting < left.length ? `${t.left(waiting)} ${errorMessage(e)}` : errorMessage(e));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  if (left.length === 0 && !busy) {
    return <Screen onClose={close}><Empty title={t.none} line={t.noneLine(name)} action={copy.habitDone.back} onAction={close} /></Screen>;
  }
  return (
    <Screen title={t.title(name)} onClose={close}
      footer={<Button kind="primary" label={copy.habitAnswer.send(name)} loading={busy} disabled={!left.every(ready)} onPress={() => void sendAll()} />}>
      <View style={styles.top}>
        <Pair size={76} alone={false} />
        <Text variant="display" accessibilityRole="header" style={styles.middle}>{t.heading(name)}</Text>
        <Text variant="body" tone="muted" style={styles.middle}>{t.line(name)}</Text>
      </View>
      {problem !== null && <Problem message={problem} />}
      {left.map((h) => (
        <Card key={h.id} habit={h} name={name} partner={world.partner} menu={world.favours} favour={favourOf(h)} open={open === h.id || !ready(h)} busy={busy}
          onOpen={() => setOpen(open === h.id ? null : h.id)} onFavour={(title) => setPicked({ ...picked, [h.id]: title })} />
      ))}
    </Screen>
  );
}

type CardProps = {
  habit: HabitRow; name: string; partner: MemberRow | null; menu: FavourRow[]; favour: string; open: boolean; busy: boolean;
  onOpen: () => void; onFavour: (title: string) => void;
};

function Card({ habit, name, partner, menu, favour, open, busy, onOpen, onFavour }: CardProps) {
  const p = useTheme();
  const total = useHabitHistory(habit.id, habit.active_from ?? '').data?.total;
  return (
    <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.line }]}>
      <Text variant="heading">{habitName(habit)}</Text>
      <Text variant="small" tone="muted">{total === undefined ? copy.habit.timesX(habit.target) : t.soFar(habit.target, total)}</Text>
      <View style={[styles.favour, { borderColor: p.line }]}>
        <View style={styles.words}>
          <Text variant="smallStrong">{t.gets(name)}</Text>
          <Text variant="body">{favour || t.pick}</Text>
        </View>
        <Button kind="pill" label={copy.habit.change} a11yLabel={t.changeFor(habitName(habit))} disabled={busy} onPress={onOpen} />
      </View>
      {open && <FavourPicker value={favour} menu={menu} partner={partner} onChange={onFavour} />}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', gap: spacing.md },
  middle: { textAlign: 'center' },
  card: { borderWidth: 1, borderRadius: radius.card, ...curve, padding: spacing.xl, gap: spacing.xs },
  favour: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md, borderTopWidth: 1, marginTop: spacing.md, paddingVertical: spacing.md },
  words: { flex: 1, minWidth: 120 },
});
