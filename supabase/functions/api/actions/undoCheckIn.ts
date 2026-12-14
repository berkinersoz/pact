import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { assertPactOpen, PACT_COLS } from './checkIn.ts';
import type { PactRow } from './checkIn.ts';

export const schema = z.object({ checkinId: z.uuid() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { data: ci, error } = await db.from('checkins')
    .select(`id, user_id, habit_id, photo_path, habits!inner(pacts!inner(${PACT_COLS}))`).eq('id', p.checkinId).maybeSingle();
  dbFail(error);
  const pact = (ci?.habits as unknown as { pacts: PactRow } | undefined)?.pacts;
  if (!ci || !pact || pact.couple_id !== c.coupleId) throw new ApiError('not_found', 404, 'No such check-in.');
  if (ci.user_id !== c.userId) throw new ApiError('not_your_habit', 403, 'That is not your check-in.');
  assertPactOpen(pact, c.now);

  const { data: rows, error: dErr } = await db.rpc('undo_check_in', { p_checkin: ci.id });
  dbFail(dErr);
  const done = (rows as { photo_path: string | null }[] | null)?.[0];
  if (!done) throw new ApiError('week_finalized', 409, 'This week is finalized.');
  if (done.photo_path) {
    const { error: rErr } = await db.storage.from('proofs').remove([done.photo_path]);
    if (rErr) console.error('proof cleanup failed', rErr.message);
  }
  const { count, error: cErr } = await db.from('checkins').select('id', { count: 'exact', head: true }).eq('habit_id', ci.habit_id);
  dbFail(cErr);
  return { count: count ?? 0 };
}
