import { z } from 'zod';
import { LINE_MAX } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { text } from '../schemas.ts';

export const schema = z.object({
  weekId: z.uuid(),
  feeling: z.enum(['heavy', 'bumpy', 'steady', 'warm', 'wonderful']),
  bestMoment: text(LINE_MAX).optional(),
});

/** How the week felt. The partner's answer becomes readable once both have given one. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { data: outcome, error } = await db.rpc('answer_week', {
    p_week: p.weekId, p_user: c.userId, p_feeling: p.feeling, p_moment: p.bestMoment ?? null, p_now: c.now.toISOString(),
  });
  dbFail(error);
  if (outcome === 'week_finalized') throw new ApiError('week_finalized', 409, 'You have both answered, so this stays as it is.');
  if (outcome !== 'ok') refuse(outcome);
  return {};
}
