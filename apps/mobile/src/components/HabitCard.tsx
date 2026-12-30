import { checkinDateAllowed } from '@pact/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { copy } from '../copy';
import { supabase } from '../supabase';
import type { CheckinRow, HabitRow, ReactionEmoji, ReactionRow } from '../types';
import { Button, colors, styles } from '../ui';

const t = copy.week;
export const EMOJIS: readonly ReactionEmoji[] = ['❤️', '🔥', '👏', '😂', '💪'];

export type HabitCardProps = {
  habit: HabitRow;
  /** This habit's check-ins. */
  checkins: CheckinRow[];
  reactions: ReactionRow[];
  /** Whose habit this is: me (I can tick and undo) or my partner (I can react). */
  mine: boolean;
  ownerName: string;
  /** On my own card: who reacts to my check-ins (my partner's name). */
  reactorName?: string;
  dates: string[];
  weekStart: string;
  activation: string;
  today: string;
  /** False once the pact is no longer active: nothing can change. */
  open: boolean;
  /** Dates with a request in flight, and dates whose last request failed. */
  busyDates: string[];
  failedDates: string[];
  photoFailed: boolean;
  onCheck: (date: string) => void;
  onUndo: (checkin: CheckinRow) => void;
  onRetry: (date: string) => void;
  onReact: (checkinId: string, emoji: ReactionEmoji) => void;
  onAddPhoto: (checkin: CheckinRow) => void;
};

const dayText = (date: string) =>
  `${copy.schedule.weekdays[new Date(`${date}T00:00:00Z`).getUTCDay()]!.short} ${Number(date.slice(8))}`;

function ProofPhoto({ path, ownerName }: { path: string; ownerName: string }) {
  const url = useQuery({
    queryKey: ['proof', path],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('proofs').createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
  });
  if (!url.data) return null;
  return <Image source={{ uri: url.data }} accessibilityLabel={t.proof(ownerName)} style={s.photo} />;
}

/** One habit this week: count / target, today's check-in, the other days, photo proof and reactions. */
export function HabitCard(p: HabitCardProps) {
  const [confirming, setConfirming] = useState<CheckinRow | null>(null);
  const title = p.habit.title;
  const byDate = new Map(p.checkins.map((c) => [c.local_date, c]));
  const allowed = (d: string) => p.open && checkinDateAllowed(d, p.weekStart, p.activation, p.today);
  const todayRow = byDate.get(p.today);
  const todayBusy = p.busyDates.includes(p.today);
  const latest = [...p.checkins].sort((a, b) => a.local_date.localeCompare(b.local_date)).at(-1);
  const reactionOf = (id: string) => p.reactions.find((r) => r.checkin_id === id);
  const canPhoto = p.mine && p.open && Platform.OS !== 'web';

  function tap(date: string, row: CheckinRow | undefined) {
    if (row) setConfirming(row);
    else p.onCheck(date);
  }

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.count}>{t.count(p.checkins.length, p.habit.target_per_week)}</Text>
      </View>

      {p.mine && p.open && allowed(p.today) && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={todayBusy ? t.savingLabel(title) : todayRow ? t.checkedLabel(title) : t.checkInLabel(title)}
          accessibilityState={{ disabled: todayBusy, checked: !!todayRow, busy: todayBusy }}
          disabled={todayBusy}
          onPress={() => tap(p.today, todayRow)}
          style={[s.today, todayRow && !todayBusy && s.todayDone, todayBusy && styles.disabled]}
        >
          <Text style={[s.todayText, todayRow && !todayBusy && s.todayTextDone]}>
            {todayBusy ? t.saving : todayRow ? t.checkedIn : t.checkIn}
          </Text>
        </Pressable>
      )}
      {p.failedDates.includes(p.today) && (
        <Pressable accessibilityRole="button" onPress={() => p.onRetry(p.today)}>
          <Text style={styles.error}>{t.retry}</Text>
        </Pressable>
      )}

      <Text style={styles.body}>{t.earlier}</Text>
      <View style={s.days}>
        {p.dates.filter((d) => d !== p.today).map((d) => {
          const row = byDate.get(d);
          const busy = p.busyDates.includes(d);
          const chip = (
            <Text style={[s.chipText, row && s.chipTextDone]}>
              {dayText(d)}{row ? ' ✓' : ''}
            </Text>
          );
          if (!p.mine) return <View key={d} style={[s.chip, row && s.chipDone]}>{chip}</View>;
          const disabled = busy || (!row && !allowed(d)) || !p.open;
          return (
            <View key={d}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={row ? t.dayLabelDone(title, d) : t.dayLabel(title, d)}
                accessibilityState={{ disabled, checked: !!row, busy }}
                disabled={disabled}
                onPress={() => tap(d, row)}
                style={[s.chip, row && s.chipDone, disabled && !row && styles.disabled]}
              >
                {busy ? <Text style={s.chipText}>{t.saving}</Text> : chip}
              </Pressable>
              {p.failedDates.includes(d) && (
                <Pressable accessibilityRole="button" onPress={() => p.onRetry(d)}>
                  <Text style={styles.error}>{t.retry}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </View>

      {confirming && (
        <View style={s.confirm}>
          <Text style={styles.label}>{t.undoTitle}</Text>
          <Button title={t.undoYes} onPress={() => { const c = confirming; setConfirming(null); p.onUndo(c); }} />
          <Button title={t.undoKeep} variant="link" onPress={() => setConfirming(null)} />
        </View>
      )}

      {canPhoto && todayRow && !todayRow.photo_path && (
        <Button
          title={todayBusy ? t.saving : t.addPhoto}
          variant="link"
          disabled={todayBusy}
          onPress={() => p.onAddPhoto(todayRow)}
        />
      )}
      {p.photoFailed && <Text style={styles.error}>{t.photoFailed}</Text>}

      {p.mine
        ? p.checkins.map((c) => {
            const r = reactionOf(c.id);
            return r ? <Text key={c.id} style={styles.body}>{t.reactedWith(p.reactorName ?? '', r.emoji)}</Text> : null;
          })
        : latest && (
            <View style={s.reacts}>
              {latest.photo_path && <ProofPhoto path={latest.photo_path} ownerName={p.ownerName} />}
              <View style={s.emojis}>
                {EMOJIS.map((e) => {
                  const on = reactionOf(latest.id)?.emoji === e;
                  return (
                    <Pressable
                      key={e}
                      accessibilityRole="button"
                      accessibilityLabel={t.reactLabel(e)}
                      accessibilityState={{ selected: on }}
                      onPress={() => p.onReact(latest.id, e)}
                      style={[s.emoji, on && s.emojiOn]}
                    >
                      <Text style={s.emojiText}>{e}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}
      {p.mine && todayRow?.photo_path && <ProofPhoto path={todayRow.photo_path} ownerName={p.ownerName} />}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '600', color: colors.text },
  count: { fontSize: 18, fontWeight: '700', color: colors.primary },
  today: { backgroundColor: colors.primary, borderRadius: 10, padding: 14, alignItems: 'center' },
  todayDone: { backgroundColor: '#DCFCE7' },
  todayText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  todayTextDone: { color: '#166534' },
  days: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 8 },
  chipDone: { backgroundColor: '#DCFCE7', borderColor: '#86EFAC' },
  chipText: { fontSize: 13, color: colors.text },
  chipTextDone: { color: '#166534', fontWeight: '600' },
  confirm: { gap: 4, padding: 10, borderRadius: 10, backgroundColor: '#F3F4F6' },
  reacts: { gap: 8 },
  emojis: { flexDirection: 'row', gap: 8 },
  emoji: { borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingVertical: 6, paddingHorizontal: 10 },
  emojiOn: { backgroundColor: '#DBEAFE', borderColor: colors.primary },
  emojiText: { fontSize: 20 },
  photo: { width: '100%', height: 180, borderRadius: 10, backgroundColor: '#F3F4F6' },
});
