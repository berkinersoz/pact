import { useRouter } from 'expo-router';
import { copy } from '../../copy';
import { weekOf } from '../../dreamView';
import { habitName, nextWeekDay, partnerName, type Ask } from '../../habitView';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { NightMoment } from '../../ui/NightMoment';
import { Pair } from '../../ui/Pair';
import { HalfRing } from '../../ui/WeekRing';
import type { HabitWorld } from '../../useHabitWorld';

const t = copy.habitAnswer;
export type End = 'sealed' | 'sent';

/** When what you both sealed begins. */
function begins(w: HabitWorld, { habit, kind }: Ask): string {
  if (kind === 'change' || habit.sealed) return t.fromNext(nextWeekDay(w));
  if (habit.status === 'active') return t.favourNext(nextWeekDay(w));
  const now = w.habits.find((h) => h.id === habit.id);
  if (now?.active_from && now.active_from > w.today) return t.tomorrow;
  const week = weekOf(w.weeks, w.today);
  const row = w.habitWeeks.find((r) => r.habit_id === habit.id && r.week_id === week?.id);
  return now && row && row.target < now.target ? t.shortWeek(row.target) : t.today;
}

export function Ending({ end, ask, world }: { end: End; ask: Ask; world: HabitWorld }) {
  const router = useRouter();
  const name = partnerName(world);
  const own = ask.habit.user_id === world.userId;
  const cue = world.habits.find((h) => h.id === ask.habit.id)?.cue ?? ask.offer.cue;
  const both = end === 'sealed';
  return (
    <NightMoment title={both ? t.sealedTitle : copy.dreamAnswer.sentTitle(name)} heading={both ? t.sealed : copy.dreamAnswer.sent(name)}
      line={both ? `${habitName(ask.habit)}, ${cue}. ${begins(world, ask)}`
        : ask.habit.sealed ? t.sentChange(name, nextWeekDay(world)) : own ? `${t.sentLine(name)} ${t.halfThere}` : t.sentLine(name)}
      art={<HalfRing you partner={both}>{both ? <Face who={own ? 'you' : 'partner'} mood="big" size={136} /> : <Pair size={76} alone={false} />}</HalfRing>}
      actions={<Button kind="onNight" label={copy.habitDone.back} onPress={() => router.back()} />} />
  );
}
