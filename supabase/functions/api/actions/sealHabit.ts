import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail, refuse } from '../errors.ts';
import { startDay, syncCouple } from '../sync.ts';

export const schema = z.object({ habitId: z.uuid(), offerId: z.uuid() });

/** Seals the version the caller has in front of them; `changed` when it is no longer the open one. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  const { data: outcome, error } = await db.rpc('seal_habit', {
    p_habit: p.habitId, p_user: c.userId, p_offer: p.offerId, p_day: await startDay(c),
  });
  dbFail(error);
  if (outcome !== 'ok') refuse(outcome);
  await syncCouple(c);
  return { status: 'active' };
}
