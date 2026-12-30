import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({ checkinId: z.uuid() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  const { data: ci, error } = await db.from('checkins')
    .select('user_id, habits!inner(couple_id)').eq('id', p.checkinId).maybeSingle();
  dbFail(error);
  const coupleId = (ci?.habits as unknown as { couple_id: string } | undefined)?.couple_id;
  if (!ci || coupleId !== c.coupleId) throw new ApiError('not_found', 404, 'No such check-in.');
  if (ci.user_id !== c.userId) refuse('not_your_habit');

  const { data, error: uErr } = await db.rpc('undo_check_in', {
    p_checkin: p.checkinId, p_user: c.userId, p_now: c.now.toISOString(),
  });
  dbFail(uErr);
  const row = (data as { outcome: string; photo_path: string | null; count: number }[])[0]!;
  if (row.outcome !== 'ok') refuse(row.outcome);
  if (row.photo_path) {
    const { error: rErr } = await db.storage.from('proofs').remove([row.photo_path]);
    if (rErr) console.error('photo cleanup did not work', rErr.message);
  }
  return { count: row.count };
}
