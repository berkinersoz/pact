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

  // One SQL function takes a share lock on the pact (serialising with finalize_pact) and writes.
  // An empty result after the open-check means a racing undo removed the row: retry once.
  let row: { checkin_id: string } | undefined;
  for (let attempt = 0; attempt < 2 && !row; attempt++) {
    const { data: rows, error: iErr } = await db.rpc('check_in', {
      p_habit: habit.id, p_user: c.userId, p_date: date, p_photo: p.photoPath ?? null,
    });
    dbFail(iErr);
    row = (rows as { checkin_id: string }[] | null)?.[0];
    if (!row && attempt === 0) {
      const { data: cur, error: cErr } = await db.from('pacts').select('status, finalize_at').eq('id', pact.id).single();
      dbFail(cErr);
      assertPactOpen(cur as Pick<PactRow, 'status' | 'finalize_at'>, c.now);
    }
  }
  if (!row) throw new ApiError('internal', 500, 'Could not record the check-in; please retry.');
  return { checkinId: row.checkin_id, count: await countFor(habit.id), target: habit.target_per_week as number };
}
