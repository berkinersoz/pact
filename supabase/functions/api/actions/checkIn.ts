import { z } from 'zod';
import { localDate } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { isoDate } from '../schemas.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({
  habitId: z.uuid(),
  localDate: isoDate.optional(),
  photoPath: z.string().min(1).max(300).optional(),
});

/** An uploaded photo must live in the caller's own folder: `<coupleId>/<userId>/<file>`. */
export function photoPathAllowed(path: string, coupleId: string, userId: string): boolean {
  const prefix = `${coupleId}/${userId}/`;
  if (!path.startsWith(prefix) || path.includes('..') || path.includes('\\')) return false;
  const rest = path.slice(prefix.length);
  return rest.length > 0 && !rest.startsWith('/') && !rest.includes('//') && !rest.endsWith('/');
}

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (p.photoPath && !photoPathAllowed(p.photoPath, c.coupleId, c.userId)) {
    throw new ApiError('invalid_input', 400, 'That photo is not in your folder.');
  }
  const today = localDate(c.now, c.timezone);
  const date = p.localDate ?? today;
  await syncCouple(c);

  const { data: habit, error } = await db.from('habits')
    .select('user_id').eq('id', p.habitId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!habit) throw new ApiError('not_found', 404, 'No such habit.');
  if (habit.user_id !== c.userId) refuse('not_your_habit');
  if (date > today) refuse('date_out_of_range');

  const { data, error: cErr } = await db.rpc('check_in', {
    p_habit: p.habitId, p_user: c.userId, p_date: date, p_photo: p.photoPath ?? null, p_now: c.now.toISOString(),
  });
  dbFail(cErr);
  const row = (data as { outcome: string; checkin_id: string; count: number; target: number }[])[0]!;
  if (row.outcome !== 'ok') refuse(row.outcome);
  return { checkinId: row.checkin_id, count: row.count, target: row.target };
}
