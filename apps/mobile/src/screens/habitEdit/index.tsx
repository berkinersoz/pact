import { MONEY_WORDS, TEXT_MAX } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { favourChoice, inSentence, type FavourChoice } from '../../habitDraft';
import { termsOf } from '../../habitOffers';
import { promiseParts } from '../../habitSentence';
import { nextWeekDay, openOffer, partnerName, placesLeft } from '../../habitView';
import { useApiMutation } from '../../queries';
import type { HabitRow } from '../../types';
import { Button } from '../../ui/Button';
import { Empty } from '../../ui/Empty';
import { FavourPicker } from '../../ui/FavourPicker';
import { LinkButton } from '../../ui/LinkButton';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { ReminderField } from '../../ui/ReminderField';
import { RepeatField } from '../../ui/RepeatField';
import { Group, Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { Sentence } from '../../ui/Sentence';
import { Switch } from '../../ui/Switch';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { useHabitWorld, type HabitWorld } from '../../useHabitWorld';
import { useMounted } from '../../useMounted';
import { HabitAnswer } from '../habitAnswer';

const t = copy.habitEdit;
type Wording = 'what' | 'cue' | 'identity';

/** Your words, reminder and Dream switch are yours to change. The number and the favour need both of you. */
export function HabitEdit({ id }: { id: string }) {
  const router = useRouter();
  const { world, failed, retry } = useHabitWorld();
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const habit = world.habits.find((h) => h.id === id && h.user_id === world.userId && h.status !== 'ended');
  if (!habit) {
    const back = () => router.back();
    return <Screen onClose={back}><Empty title={copy.habitDetail.gone} line={copy.habitDetail.goneLine} action={copy.habitDone.back} onAction={back} /></Screen>;
  }
  // An idea of your partner's gets its answer first.
  const open = openOffer(world, habit.id);
  return open && open.from_user !== world.userId ? <HabitAnswer id={id} /> : <Edit world={world} habit={habit} />;
}

/** The version your partner has or last had, else what is agreed. */
function lastTerms(w: HabitWorld, habit: HabitRow) {
  const resting = habit.status === 'resting' ? w.habitOffers.find((o) => o.habit_id === habit.id && o.from_user === w.userId) : undefined;
  return termsOf(openOffer(w, habit.id) ?? resting ?? habit);
}

function Edit({ world, habit }: { world: HabitWorld; habit: HabitRow }) {
  const router = useRouter();
  const p = useTheme();
  const mounted = useMounted();
  const partner = world.partner && partnerName(world);
  const terms = lastTerms(world, habit);
  const row = world.favours.find((f) => f.id === terms.favourId);
  const before = row && !row.removed_by ? row.title : '';
  // What the fields began with, so that a save sends only what you changed.
  const [start, setStart] = useState(() => ({ ...pick(habit), target: terms.target, favour: before }));
  const [now, setNow] = useState(start);
  const [writing, setWriting] = useState<Wording | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const update = useApiMutation<unknown, { habitId: string } & Partial<Record<Wording, string>> & { reminderTime?: string | null; countsTowardDream?: boolean }>('updateHabit');
  const send = useApiMutation<unknown, { habitId: string; seenOfferId: string | null; target: number; cue: string; favour?: FavourChoice }>('sendHabitOffer');

  const set = (part: Partial<typeof now>) => setNow({ ...now, ...part });
  const resting = habit.status === 'resting';
  const numbers = now.target !== start.target || now.favour.trim() !== start.favour;
  const asks = !!partner && (numbers || resting);
  const words = (['what', 'cue', 'identity'] as const).filter((part) => now[part].trim() !== start[part]);
  const mine = words.length > 0 || now.reminder !== start.reminder || now.counts !== start.counts;
  const written = (['what', 'cue', 'identity'] as const).every((part) => now[part].trim() !== '');
  const favourOk = !asks || (now.favour.trim() !== '' && !MONEY_WORDS.test(now.favour));
  const full = resting && placesLeft(world) <= 0;
  const dream = world.dreams.find((d) => d.status === 'active')?.name ?? null;

  const save = async () => {
    if (!numbers && !mine && !resting) return router.back();
    setBusy(true);
    setProblem(null);
    let sent = false;
    try {
      // The number goes first, with the words your partner knows. New words then join the version that is on its way.
      if (numbers || resting) {
        await send.mutateAsync({ habitId: habit.id, seenOfferId: openOffer(world, habit.id)?.id ?? null, target: now.target, cue: terms.cue,
          ...(partner ? { favour: favourChoice(now.favour, world.favours) } : {}) });
        sent = true;
        if (mounted.current) setStart((s) => ({ ...s, target: now.target, favour: now.favour.trim() }));
      }
      if (mine) {
        await update.mutateAsync({
          habitId: habit.id, ...Object.fromEntries(words.map((part) => [part, now[part].trim()])),
          ...(now.reminder !== start.reminder && { reminderTime: now.reminder }), ...(now.counts !== start.counts && { countsTowardDream: now.counts }),
        });
      }
      if (mounted.current) router.back();
    } catch (e) {
      if (!mounted.current) return;
      const why = errorMessage(e);
      setProblem(sent ? (partner ? t.onlySent(partner, why) : t.onlyNumber(why)) : why);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <Screen title={t.title} onClose={() => router.back()}
      footer={
        <>
          <LinkButton tone="danger" label={t.end} disabled={busy} onPress={() => router.push(`/habit/end?id=${habit.id}` as never)} />
          <Button kind="primary" label={asks ? copy.habitAnswer.send(partner!) : t.save} loading={busy} disabled={!written || !favourOk || full} onPress={() => void save()} />
        </>
      }>
      {full ? <Problem message={copy.today.full} /> : problem !== null && <Problem message={problem} />}
      <Sentence parts={promiseParts(now)} size="heading" active={writing ?? undefined} onPart={(part) => setWriting(part as Wording)} />
      {writing && <TextField key={writing} label={copy.habitNew[writing].title} value={now[writing]} onChange={(words) => set({ [writing]: words })} maxLength={TEXT_MAX} input={{ autoFocus: true, returnKeyType: 'done' }} />}
      <RepeatField value={now.target} onChange={(target) => set({ target })} />
      {partner && (
        <View style={styles.part}>
          <Group>
            <Row label={copy.habit.ifSlips} detail={now.favour ? copy.habit.gets(partner, inSentence(now.favour)) : copy.habitShow.pick}
              end={<Button kind="pill" label={copy.habit.change} a11yLabel={copy.habit.changeFavour} onPress={() => setPicking(!picking)} />} />
          </Group>
          {(picking || !favourOk) && <FavourPicker value={now.favour} first={before || undefined} menu={world.favours} partner={world.partner} onChange={(favour) => set({ favour })} />}
        </View>
      )}
      <ReminderField value={now.reminder} usual={world.members.find((m) => m.user_id === world.userId)?.reminder_time.slice(0, 5) ?? '19:00'} onChange={(reminder) => set({ reminder })} />
      {dream && (
        <Group>
          <Row label={copy.habit.countsToward(dream)} end={<Switch label={copy.habit.countsToward(dream)} value={now.counts} onChange={(counts) => set({ counts })} />} />
        </Group>
      )}
      {asks && (
        <View style={[styles.note, { backgroundColor: p.partnerSoft }]} accessibilityLiveRegion="polite">
          <Text variant="body">{habit.sealed ? t.seals(partner!, nextWeekDay(world)) : t.starts(partner!)}</Text>
        </View>
      )}
    </Screen>
  );
}

const pick = (h: HabitRow) => ({ what: h.what, cue: h.cue, identity: h.identity, reminder: h.reminder_time?.slice(0, 5) ?? null, counts: h.counts_toward_dream });

const styles = StyleSheet.create({
  part: { gap: spacing.lg },
  note: { borderRadius: radius.pill, ...curve, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
});
