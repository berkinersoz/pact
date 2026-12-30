import { settleWeek } from '../../../packages/core/src/index.ts';
import type { HabitWeek, WeekResult } from '../../../packages/core/src/index.ts';
import { db } from './db.ts';
import { dbFail } from './errors.ts';

type Snapshot = { revision: number; members: string[]; habits: HabitWeek[] };
export type Step = { dreamId: string; number: number; arrived: boolean };

async function snapshot(weekId: string): Promise<Snapshot> {
  const { data, error } = await db.rpc('week_snapshot', { p_week: weekId });
  dbFail(error);
  return data as Snapshot;
}

/** Settles a week if it is due: past its deadline, or confirmed by both. Otherwise does nothing. */
export async function finalizeWeek(weekId: string, now: Date): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const s = await snapshot(weekId);
    const { data: outcome, error } = await db.rpc('finalize_week', {
      p_week: weekId, p_now: now.toISOString(), p_revision: s.revision, p_payload: settleWeek(s),
    });
    dbFail(error);
    // `stale`: a check-in landed after the snapshot, so work it out again.
    if (outcome !== 'stale') return;
  }
  throw new Error(`week ${weekId} kept changing while it was being settled`);
}

/** What an open week would end with if it were settled now. */
export async function previewWeek(weekId: string): Promise<WeekResult & { step: Step | null }> {
  const result = settleWeek(await snapshot(weekId));
  if (!result.good) return { ...result, step: null };
  const { data, error } = await db.rpc('next_step', { p_week: weekId });
  dbFail(error);
  const next = (data as { dream_id: string; number: number; arrived: boolean }[])[0];
  return { ...result, step: next ? { dreamId: next.dream_id, number: next.number, arrived: next.arrived } : null };
}

/** How a final week ended, as it was stored. */
export async function weekResult(weekId: string): Promise<WeekResult & { step: Step | null }> {
  const [week, habits, jar] = await Promise.all([
    db.from('weeks').select('good, dream_id, step_number, dreams(steps, status)').eq('id', weekId).single(),
    db.from('habit_weeks').select('habitId:habit_id, userId:user_id, target, count, kept').eq('week_id', weekId).order('habit_id'),
    db.from('jar_entries').select('habitId:habit_id, favourId:favour_id, owedBy:owed_by, owedTo:owed_to')
      .eq('week_id', weekId).order('habit_id'),
  ]);
  dbFail(week.error);
  dbFail(habits.error);
  dbFail(jar.error);
  const w = week.data!;
  const dream = w.dreams as unknown as { steps: number; status: string } | null;
  return {
    habits: habits.data as WeekResult['habits'],
    jar: jar.data as WeekResult['jar'],
    good: w.good!,
    step: dream
      ? { dreamId: w.dream_id, number: w.step_number, arrived: dream.status === 'arrived' && w.step_number === dream.steps }
      : null,
  };
}
