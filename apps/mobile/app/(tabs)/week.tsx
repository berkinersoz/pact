import { localDate, weekDates } from '@pact/core';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { HabitCard } from '../../src/components/HabitCard';
import { RescueSheet } from '../../src/components/RescueSheet';
import { now } from '../../src/clock';
import { copy } from '../../src/copy';
import { errorMessage } from '../../src/errors';
import {
  pickWeekView, useApiMutation, useCouple, useCurrentPacts, useMe, useSeason, useWeekData,
} from '../../src/queries';
import { ApiFailure } from '../../src/api';
import type { CheckinRow, PactRow, ReactionEmoji } from '../../src/types';
import { uploadProof } from '../../src/uploadProof';
import { Button, Loading, colors, styles } from '../../src/ui';

const t = copy.week;
type Kind = 'check' | 'undo';
const key = (habitId: string, date: string) => `${habitId}|${date}`;

/** This week: my habits and my partner's, check-ins, photo proof, reactions and rescue. */
export default function Week() {
  const router = useRouter();
  const me = useMe();
  const couple = useCouple();
  const pactQ = useCurrentPacts();
  const season = useSeason();
  const tz = couple.data?.couple.timezone;
  const view = tz && pactQ.data ? pickWeekView(pactQ.data, localDate(new Date(), tz), now().getTime()) : null;
  const pact = view?.current ?? null;
  const week = useWeekData(pact && pact.status !== 'draft' ? pact.id : undefined);
  const checkIn = useApiMutation<unknown, { habitId: string; localDate: string; photoPath?: string }>('checkIn');
  const undo = useApiMutation<unknown, { checkinId: string }>('undoCheckIn');
  const react = useApiMutation<unknown, { checkinId: string; emoji: ReactionEmoji }>('react');
  const rescue = useApiMutation<unknown, { pactId: string; act: string }>('rescue');

  const [busy, setBusy] = useState<string[]>([]);
  const [failed, setFailed] = useState<Record<string, Kind>>({});
  const [finalized, setFinalized] = useState(false);
  const [photoFailed, setPhotoFailed] = useState<string | null>(null);
  const [rescuing, setRescuing] = useState(false);
  const [rescueError, setRescueError] = useState<string | null>(null);

  const header = (
    <View style={s.header}>
      <Text style={styles.title}>{t.title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t.settings} onPress={() => router.push('/settings' as never)}>
        <Text style={s.gear}>{t.gear}</Text>
      </Pressable>
    </View>
  );

  if (pactQ.isError || couple.isError || week.isError || me.isError || season.isError) {
    return (
      <View style={styles.screen}>
        {header}
        <Text style={styles.error}>{copy.errors.loadFailed}</Text>
        <Button title={copy.errors.retry} onPress={() => {
          void pactQ.refetch(); void couple.refetch(); void week.refetch(); void me.refetch(); void season.refetch();
        }} />
      </View>
    );
  }
  if (!couple.data || !me.data || !view || season.isPending) return <Loading label={copy.loading} />;

  // Without an active Dream the setup form is a dead end: send them to start one instead.
  const dreamActive = season.data?.status === 'active';
  const goCard = (title: string, body: string, target: string) => (
    <Pressable key={title} accessibilityRole="button" style={s.setupCard} onPress={() => router.push(target as never)}>
      <Text style={s.setupTitle}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </Pressable>
  );
  const settleCard = (p: PactRow) => (
    <Pressable key={`settle-${p.id}`} accessibilityRole="button" style={s.setupCard} onPress={() => router.push(`/settle/${p.id}` as never)}>
      <Text style={s.setupTitle}>{t.settleTitle}</Text>
      <Text style={styles.body}>{t.settleBody}</Text>
    </Pressable>
  );
  const setupCard = () =>
    dreamActive ? goCard(t.setupTitle, t.setupBody, '/pact/setup') : goCard(t.dreamTitle, t.dreamBody, '/dream/new');
  // Cards that sit above the week: an earlier week still settling, then next week's pact.
  const banners = [
    view.settling && settleCard(view.settling),
    view.nextDraft && goCard(t.finishTitle, t.finishBody, '/pact/setup'),
    view.needsNextSetup &&
      (dreamActive ? goCard(t.nextTitle, t.nextBody, '/pact/setup') : goCard(t.dreamTitle, t.dreamBody, '/dream/new')),
  ];
  const goSetup = (card: React.ReactNode) => (
    <View style={styles.screen}>
      {header}
      {banners}
      {card}
    </View>
  );
  if (!pact) return goSetup(setupCard());
  if (pact.status === 'draft') return goSetup(goCard(t.finishTitle, t.finishBody, '/pact/setup'));
  if (!week.data) return <Loading label={copy.loading} />;

  const { timezone, id: coupleId } = couple.data.couple;
  const userId = me.data.userId;
  const partner = couple.data.partner;
  const partnerName = partner?.display_name ?? '';
  const today = localDate(new Date(), timezone);
  const activation = pact.activation_date ?? pact.week_start;
  const open = pact.status === 'active' && Date.now() < Date.parse(pact.finalize_at);
  const settleOpen = pact.status === 'active' && now().getTime() >= Date.parse(pact.settle_opens_at);
  const { habits, checkins, reactions, rescues } = week.data;

  const mark = (k: string, on: boolean) => setBusy((b) => (on ? [...b, k] : b.filter((x) => x !== k)));

  /** Runs one request for a habit day: pending while it runs; on failure nothing changes but the retry message. */
  async function run(habitId: string, date: string, kind: Kind, call: () => Promise<unknown>) {
    const k = key(habitId, date);
    mark(k, true);
    setFailed(({ [k]: _drop, ...rest }) => rest);
    setFinalized(false);
    try {
      await call();
    } catch (e) {
      // A finalized week cannot change: say so instead of offering a retry that can never work.
      if (e instanceof ApiFailure && e.code === 'week_finalized') setFinalized(true);
      else setFailed((f) => ({ ...f, [k]: kind }));
    } finally {
      mark(k, false);
    }
  }

  const check = (habitId: string, date: string) =>
    run(habitId, date, 'check', () => checkIn.mutateAsync({ habitId, localDate: date }));
  const remove = (c: CheckinRow) =>
    run(c.habit_id, c.local_date, 'undo', () => undo.mutateAsync({ checkinId: c.id }));
  const retry = (habitId: string, date: string, checkin: CheckinRow | undefined) =>
    failed[key(habitId, date)] === 'undo' && checkin ? remove(checkin) : check(habitId, date);

  async function addPhoto(c: CheckinRow) {
    const k = key(c.habit_id, c.local_date);
    setPhotoFailed(null);
    mark(k, true);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      const uri = picked.canceled ? null : picked.assets[0]?.uri;
      if (!uri) return;
      const photoPath = await uploadProof(coupleId, userId, uri);
      await checkIn.mutateAsync({ habitId: c.habit_id, localDate: c.local_date, photoPath });
    } catch {
      setPhotoFailed(c.habit_id);
    } finally {
      mark(k, false);
    }
  }

  async function sendRescue(act: string) {
    setRescueError(null);
    try {
      await rescue.mutateAsync({ pactId: pact!.id, act });
      setRescuing(false);
    } catch (e) {
      setRescueError(errorMessage(e));
    }
  }

  const mine = habits.filter((h) => h.user_id === userId);
  const theirs = habits.filter((h) => h.user_id !== userId);
  const countOf = (habitId: string) => checkins.filter((c) => c.habit_id === habitId).length;
  const partnerBehind = theirs.some((h) => countOf(h.id) < h.target_per_week);
  const alreadyRescued = rescues.some((r) => r.rescuer_id === userId);

  const card = (h: (typeof habits)[number], isMine: boolean) => {
    const rows = checkins.filter((c) => c.habit_id === h.id);
    const forHabit = (list: string[]) => list.filter((k) => k.startsWith(`${h.id}|`)).map((k) => k.split('|')[1]!);
    return (
      <HabitCard
        key={h.id}
        habit={h}
        checkins={rows}
        reactions={reactions.filter((r) => rows.some((c) => c.id === r.checkin_id))}
        mine={isMine}
        ownerName={isMine ? copy.week.myHeading : partnerName}
        reactorName={partnerName}
        dates={weekDates(pact.week_start)}
        weekStart={pact.week_start}
        activation={activation}
        today={today}
        open={open}
        busyDates={forHabit(busy)}
        failedDates={forHabit(Object.keys(failed))}
        photoFailed={photoFailed === h.id}
        onCheck={(d) => void check(h.id, d)}
        onUndo={(c) => void remove(c)}
        onRetry={(d) => void retry(h.id, d, rows.find((c) => c.local_date === d))}
        onReact={(checkinId, emoji) => void react.mutateAsync({ checkinId, emoji }).catch(() => {})}
        onAddPhoto={(c) => void addPhoto(c)}
      />
    );
  };

  return (
    <View style={styles.screen}>
      {header}
      <ScrollView contentContainerStyle={s.list}>
        {finalized && <Text style={styles.error}>{copy.errors.week_finalized}</Text>}
        {banners}
        {settleOpen && settleCard(pact)}
        <Text style={styles.label}>{t.myHeading}</Text>
        {mine.map((h) => card(h, true))}
        {partner && <Text style={styles.label}>{t.partnerHeading(partnerName)}</Text>}
        {theirs.map((h) => card(h, false))}
        {open && partner && partnerBehind && !alreadyRescued && (
          <Button title={t.rescue(partnerName)} onPress={() => { setRescueError(null); setRescuing(true); }} />
        )}
        {alreadyRescued && <Text style={styles.body}>{t.rescued(partnerName)}</Text>}
      </ScrollView>
      {rescuing && (
        <RescueSheet
          partnerName={partnerName}
          sending={rescue.isPending}
          error={rescueError}
          onSend={(act) => void sendRescue(act)}
          onClose={() => setRescuing(false)}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gear: { fontSize: 26, color: colors.text, padding: 4 },
  list: { gap: 12, paddingBottom: 32 },
  setupCard: { borderWidth: 1, borderColor: colors.primary, borderRadius: 14, padding: 18, gap: 6 },
  setupTitle: { fontSize: 20, fontWeight: '700', color: colors.primary },
});
