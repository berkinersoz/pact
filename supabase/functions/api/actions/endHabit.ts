import { z } from 'zod';
import { localDate } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail, refuse } from '../errors.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({ habitId: z.uuid() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  const { data: outcome, error } = await db.rpc('end_habit', {
    p_habit: p.habitId, p_user: c.userId, p_day: localDate(c.now, c.timezone),
  });
  dbFail(error);
  if (outcome !== 'ok') refuse(outcome);
  return {};
}
