import {
  addWeeks, daysLeftInWeek, localDate, maxHabits, SEASON_WEEKS, seasonWeekIndex, setupWeekOptions, validateHabits, weekEnd,
  weekStartFor,
} from '@pact/core';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import {
  useActiveForfeits, useApiMutation, useCouple, useMe, usePactWeekStarts, useSeason, useSetupPact,
} from '../../src/queries';
import { Button, Loading, colors, styles } from '../../src/ui';

const t = copy.pact;
const POLL_MS = 5000;
const MAX_TITLE = 40;
const DEFAULT_TARGET = 3;

type HabitInput = { title: string; targetPerWeek: number };
type SaveParams = { weekStart: string; habits: HabitInput[]; forfeitItemId: string };

/** `limit_exceeded` means too many habits here (elsewhere it means a second Dream). */
function setupError(e: unknown): string {
  return e instanceof ApiFailure && e.code === 'limit_exceeded' ? t.limitExceeded : errorMessage(e);
}

function Choice(props: { label: string; selected: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ selected: props.selected, disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[s.choice, props.selected && s.choiceOn]}
    >
      <Text style={[s.choiceText, props.selected && s.choiceTextOn]}>{props.label}</Text>
    </Pressable>
  );
}

/** Set up this week's pact: your habits and forfeit, then sign once your partner has saved theirs. */
export default function PactSetup() {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const me = useMe();
  const couple = useCouple();
  const existing = usePactWeekStarts();
  const forfeits = useActiveForfeits();
  const season = useSeason();
  const setup = useSetupPact({ refetchInterval: done ? false : POLL_MS });
  const save = useApiMutation<{ pactId: string }, SaveParams>('saveDraft');
  const sign = useApiMutation<{ status: 'draft' | 'active' }, { pactId: string; revision: number }>('signPact');

  const [pickedWeek, setPickedWeek] = useState<string | null>(null);
  const [editedHabits, setEditedHabits] = useState<HabitInput[] | null>(null);
  const [editedForfeit, setEditedForfeit] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [watchId, setWatchId] = useState<string | null>(null);

  const draft = setup.data?.draft ?? null;
  const pacts = setup.data?.pacts;
  useEffect(() => {
    if (draft && draft.id !== watchId) setWatchId(draft.id);
  }, [draft, watchId]);
  // The draft I was looking at is now an active pact: both partners have signed.
  const activated = !!watchId && !draft && !!pacts?.some((p) => p.id === watchId && p.status === 'active');
  useEffect(() => {
    if (activated) {
      setDone(true);
      router.replace('/(tabs)/week' as never);
    }
  }, [activated, router]);

  if (setup.isError || couple.isError || existing.isError || forfeits.isError || season.isError) {
    return (
      <Screen>
        <Text style={styles.error}>{copy.errors.loadFailed}</Text>
        <Button title={copy.errors.retry} onPress={() => {
          void setup.refetch(); void couple.refetch(); void existing.refetch(); void forfeits.refetch(); void season.refetch();
        }} />
      </Screen>
    );
  }
  if (!setup.data || !couple.data || !existing.data || !forfeits.data || !me.data || season.isPending) {
    return <Loading label={copy.loading} />;
  }

  // Weekly pacts belong to an active Dream (saveDraft refuses without one): offer to start one.
  const activeSeason = season.data?.status === 'active' ? season.data : null;
  if (!activeSeason) {
    return (
      <Screen>
        <Button variant="link" title={t.back} onPress={() => router.back()} />
        <Text style={styles.title}>{t.noSeasonTitle}</Text>
        <Text style={styles.body}>{t.noSeasonBody}</Text>
        <Button title={t.startDream} onPress={() => router.replace('/dream/new' as never)} />
      </Screen>
    );
  }

  const userId = me.data.userId;
  const { timezone, settle_weekday, is_premium } = couple.data.couple;
  const isPremium = is_premium === true;
  const partner = couple.data.partner;
  const partnerName = partner?.display_name ?? '';
  const today = localDate(new Date(), timezone);

  // The week: the couple's draft if there is one, else one of the offered weeks.
  // Only weeks inside the Dream's 8 weeks (saveDraft refuses the rest).
  const first = activeSeason.first_week_start;
  const options = setupWeekOptions(today, settle_weekday, existing.data)
    .filter((ws) => ws >= first && seasonWeekIndex(first, ws) <= SEASON_WEEKS);
  const weekStart = draft?.week_start ?? (pickedWeek && options.includes(pickedWeek) ? pickedWeek : options[0]);
  if (!weekStart) return <Screen><Text style={styles.body}>{t.noWeek}</Text></Screen>;
  const week: string = weekStart; // a const, so closures below keep it as a string
  const activation = today > week ? today : week;
  const daysLeft = daysLeftInWeek(weekStart, activation);
  const currentWeek = weekStartFor(today, settle_weekday);
  const weekLabel = (ws: string) =>
    ws === currentWeek ? t.thisWeek : ws === addWeeks(currentWeek, 1) ? t.nextWeek : t.upcomingWeek;

  // Saved sides, from the pact's rows.
  const saved = (uid: string) => ({
    habits: (setup.data.habits.filter((h) => h.user_id === uid))
      .map((h) => ({ title: h.title, targetPerWeek: h.target_per_week })),
    forfeit: setup.data.commitments.find((c) => c.user_id === uid)?.forfeit_item_id ?? null,
  });
  const mine = saved(userId);
  const theirs = partner ? saved(partner.user_id) : { habits: [], forfeit: null };
  const myMax = maxHabits(isPremium);

  const habits = (editedHabits ?? (mine.habits.length ? mine.habits : [{ title: '', targetPerWeek: DEFAULT_TARGET }]))
    .map((h) => ({ ...h, targetPerWeek: Math.min(h.targetPerWeek, daysLeft) }));
  const forfeitId = editedForfeit ?? mine.forfeit;
  const cleanHabits = habits.map((h) => ({ title: h.title.trim(), targetPerWeek: h.targetPerWeek }));

  const myHabitsSaved = mine.habits.length > 0 && !!mine.forfeit;
  const partnerSaved = theirs.habits.length > 0 && !!theirs.forfeit;
  const dirty =
    !myHabitsSaved || forfeitId !== mine.forfeit || JSON.stringify(cleanHabits) !== JSON.stringify(mine.habits);
  const valid =
    !!forfeitId && validateHabits(cleanHabits, { isPremium, weekStart, activationDate: activation }) === null;
  const iSigned = !!draft?.signed_by.includes(userId);
  const canSign = !!draft && myHabitsSaved && !dirty && partnerSaved && !iSigned && !sign.isPending;

  function setHabit(i: number, patch: Partial<HabitInput>) {
    setEditedHabits(habits.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  }

  function saveHabits() {
    if (!valid || !forfeitId || save.isPending) return;
    sign.reset();
    save.mutate({ weekStart: week, habits: cleanHabits, forfeitItemId: forfeitId });
  }

  async function signPact() {
    if (!canSign || !draft) return;
    setStale(false);
    const shown = draft.revision;
    // Make sure the pact is still the one on screen before signing it.
    const fresh = await setup.refetch();
    const latest = fresh?.data?.draft;
    if (latest && latest.revision !== shown) {
      setStale(true);
      return;
    }
    sign.mutate(
      { pactId: draft.id, revision: shown },
      {
        onSuccess: (r) => {
          if (r.status === 'active') {
            setDone(true);
            router.replace('/(tabs)/week' as never);
          }
        },
        onError: (e) => {
          if (e.code === 'pact_locked') void setup.refetch();
        },
      },
    );
  }

  const error = stale ? copy.errors.pact_locked : save.error ? setupError(save.error) : sign.error ? setupError(sign.error) : null;
  const activeForfeits = forfeits.data;

  return (
    <ScrollView contentContainerStyle={[styles.screen, { flexGrow: 1 }]}>
      <Button variant="link" title={t.back} onPress={() => router.back()} />
      <Text style={styles.title}>{t.title}</Text>

      {!draft && options.length > 1 && (
        <>
          <Text style={styles.label}>{t.weekHeading}</Text>
          <View style={s.row}>
            {options.map((ws) => (
              <Choice key={ws} label={weekLabel(ws)} selected={ws === weekStart} onPress={() => setPickedWeek(ws)} />
            ))}
          </View>
        </>
      )}
      <Text style={styles.body}>{t.range(weekStart, weekEnd(weekStart))}</Text>

      <Text style={styles.label}>{t.habitsHeading}</Text>
      {habits.map((h, i) => (
        <View key={i} style={s.habit}>
          <TextInput accessibilityLabel={t.habitLabel(i + 1)} style={styles.input} value={h.title}
            onChangeText={(v) => setHabit(i, { title: v })} placeholder={t.habitPlaceholder} maxLength={MAX_TITLE}
            editable={!iSigned} />
          <View style={s.row}>
            <Button title={copy.dream.stepLessGlyph} accessibilityLabel={t.targetLess(i + 1)}
              disabled={iSigned || h.targetPerWeek <= 1}
              onPress={() => setHabit(i, { targetPerWeek: Math.max(1, h.targetPerWeek - 1) })} />
            <Text accessibilityLabel={t.targetLabel(i + 1)} style={s.value}>{h.targetPerWeek}</Text>
            <Button title={copy.dream.stepMoreGlyph} accessibilityLabel={t.targetMore(i + 1)}
              disabled={iSigned || h.targetPerWeek >= daysLeft}
              onPress={() => setHabit(i, { targetPerWeek: Math.min(daysLeft, h.targetPerWeek + 1) })} />
          </View>
          <Text style={styles.body}>{t.daysPerWeek(h.targetPerWeek, daysLeft)}</Text>
          {habits.length > 1 && !iSigned && (
            <Button variant="link" title={t.remove} accessibilityLabel={t.removeHabit(i + 1)}
              onPress={() => setEditedHabits(habits.filter((_, j) => j !== i))} />
          )}
        </View>
      ))}
      {habits.length < myMax && !iSigned && (
        <Button variant="link" title={t.addHabit}
          onPress={() => setEditedHabits([...habits, { title: '', targetPerWeek: Math.min(DEFAULT_TARGET, daysLeft) }])} />
      )}
      {!isPremium && <Text style={styles.body}>{t.freeHabitNote}</Text>}

      <Text style={styles.label}>{t.forfeitHeading}</Text>
      {activeForfeits.length === 0 && <Text style={styles.body}>{t.forfeitNone}</Text>}
      <View style={s.row}>
        {activeForfeits.map((f) => (
          <Choice key={f.id} label={f.title} selected={forfeitId === f.id} disabled={iSigned}
            onPress={() => setEditedForfeit(f.id)} />
        ))}
      </View>
      <Button variant="link" title={t.openMenu} onPress={() => router.push('/forfeits' as never)} />

      {partnerSaved && (
        <>
          <Text style={styles.label}>{t.partnerHeading(partnerName)}</Text>
          {theirs.habits.map((h, i) => (
            <Text key={i} style={styles.body}>{t.partnerHabit(h.title, h.targetPerWeek)}</Text>
          ))}
        </>
      )}

      {error && <Text style={styles.error}>{error}</Text>}
      {!iSigned && (
        <Button title={save.isPending ? t.saving : t.save} onPress={saveHabits} disabled={!valid || !dirty || save.isPending} />
      )}
      {save.isSuccess && !dirty && <Text style={styles.body}>{t.saved}</Text>}

      {iSigned ? (
        <Text style={styles.body}>{t.waitingForPartnerSign(partnerName)}</Text>
      ) : (
        <>
          {!partnerSaved && <Text style={styles.body}>{t.waitingForPartner(partnerName)}</Text>}
          {partnerSaved && myHabitsSaved && dirty && <Text style={styles.body}>{t.unsaved}</Text>}
          {partnerSaved && !myHabitsSaved && <Text style={styles.body}>{t.saveFirst}</Text>}
          <Button title={sign.isPending ? t.signing : t.sign} accessibilityLabel={t.sign} onPress={() => void signPact()} disabled={!canSign} />
        </>
      )}
    </ScrollView>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  habit: { gap: 6 },
  value: { fontSize: 28, fontWeight: '700', color: colors.text, minWidth: 32, textAlign: 'center' },
  choice: { borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12 },
  choiceOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.text, fontSize: 15 },
  choiceTextOn: { color: '#FFFFFF', fontWeight: '600' },
});
