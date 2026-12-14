import { z } from 'zod';
import { checkinDateAllowed, localDate } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { isoDate } from '../schemas.ts';

export const schema = z.object({
  habitId: z.uuid(),
  localDate: isoDate.optional(),
  photoPath: z.string().min(1).max(300).optional(),
});

/** A proof photo must live in the caller's own folder: `<coupleId>/<userId>/<file>`. */
export function photoPathAllowed(path: string, coupleId: string, userId: string): boolean {
  const prefix = `${coupleId}/${userId}/`;
  if (!path.startsWith(prefix) || path.includes('..') || path.includes('\\')) return false;
  const rest = path.slice(prefix.length);
  return rest.length > 0 && !rest.startsWith('/') && !rest.includes('//') && !rest.endsWith('/');
}

export type PactRow = { id: string; couple_id: string; status: string; week_start: string; activation_date: string | null; finalize_at: string };

/** Throws unless the pact still accepts check-in changes at `at`. */
export function assertPactOpen(pact: Pick<PactRow, 'status' | 'finalize_at'>, at: Date): void {
  if (pact.status === 'draft') throw new ApiError('pact_locked', 409, 'This pact is not signed yet.');
  if (pact.status !== 'active' || at.getTime() >= Date.parse(pact.finalize_at)) {
    throw new ApiError('week_finalized', 409, 'This week is finalized.');
  }
}

export const PACT_COLS = 'id, couple_id, status, week_start, activation_date, finalize_at';

async function countFor(habitId: string): Promise<number> {
  const { count, error } = await db.from('checkins').select('id', { count: 'exact', head: true }).eq('habit_id', habitId);
  dbFail(error);
  return count ?? 0;
}

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (p.photoPath && !photoPathAllowed(p.photoPath, c.coupleId, c.userId)) {
    throw new ApiError('invalid_input', 400, 'That photo is not in your folder.');
  }

  const { data: habit, error } = await db.from('habits')
    .select(`id, user_id, target_per_week, pacts!inner(${PACT_COLS})`).eq('id', p.habitId).maybeSingle();
  dbFail(error);
  const pact = habit?.pacts as unknown as PactRow | undefined;
  if (!habit || !pact || pact.couple_id !== c.coupleId) throw new ApiError('not_found', 404, 'No such habit.');
  if (habit.user_id !== c.userId) throw new ApiError('not_your_habit', 403, 'That is not your habit.');
  assertPactOpen(pact, c.now);

  const today = localDate(c.now, c.timezone);
  const date = p.localDate ?? today;
  if (!checkinDateAllowed(date, pact.week_start, pact.activation_date ?? pact.week_start, today)) {
    throw new ApiError('date_out_of_range', 400, 'You cannot check in on that date.');
  }

  // Race-safe: the unique (habit_id, local_date) constraint decides; losers just read the winner's row.
  const { error: iErr } = await db.from('checkins').upsert(
    { habit_id: habit.id, user_id: c.userId, local_date: date, photo_path: p.photoPath ?? null },
    { onConflict: 'habit_id,local_date', ignoreDuplicates: true },
  );
  dbFail(iErr);
  const { data: row, error: sErr } = await db.from('checkins')
    .select('id, photo_path').eq('habit_id', habit.id).eq('local_date', date).single();
  dbFail(sErr);
  if (p.photoPath && !row.photo_path) {
    const { error: uErr } = await db.from('checkins').update({ photo_path: p.photoPath }).eq('id', row.id).is('photo_path', null);
    dbFail(uErr);
  }
  return { checkinId: row.id as string, count: await countFor(habit.id), target: habit.target_per_week as number };
}
