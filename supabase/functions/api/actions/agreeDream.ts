import { z } from 'zod';
import { localDate } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail, refuse } from '../errors.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({ dreamId: z.uuid(), offerId: z.uuid() });

/** Agrees to the version the caller has in front of them; `changed` when it is no longer the open one. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  const { data: outcome, error } = await db.rpc('agree_dream', {
    p_dream: p.dreamId, p_user: c.userId, p_offer: p.offerId, p_day: localDate(c.now, c.timezone),
  });
  dbFail(error);
  if (outcome !== 'ok') refuse(outcome);
  return { status: 'active' };
}
