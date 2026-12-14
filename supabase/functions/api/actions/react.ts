import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const EMOJIS = ['❤️', '🔥', '👏', '😂', '💪'] as const;
export const schema = z.object({ checkinId: z.uuid(), emoji: z.enum(EMOJIS) });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { data: ci, error } = await db.from('checkins')
    .select('id, user_id, habits!inner(pacts!inner(couple_id))').eq('id', p.checkinId).maybeSingle();
  dbFail(error);
  const coupleId = (ci?.habits as unknown as { pacts: { couple_id: string } } | undefined)?.pacts.couple_id;
  if (!ci || coupleId !== c.coupleId) throw new ApiError('not_found', 404, 'No such check-in.');
  if (ci.user_id === c.userId) throw new ApiError('not_your_habit', 403, 'You cannot react to your own check-in.');

  const { error: uErr } = await db.from('reactions')
    .upsert({ checkin_id: ci.id, user_id: c.userId, emoji: p.emoji }, { onConflict: 'checkin_id' });
  if (uErr?.code === '23514') throw new ApiError('invalid_input', 400, 'That emoji is not allowed.');
  dbFail(uErr);
  return {};
}
