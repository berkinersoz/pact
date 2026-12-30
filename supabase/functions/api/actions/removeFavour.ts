import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const schema = z.object({ favourId: z.uuid() });

/** Takes a favour off the menu for good. What is already in the Jar stays. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { data: favour, error } = await db.from('favours')
    .select('id').eq('id', p.favourId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!favour) throw new ApiError('not_found', 404, 'No such favour.');
  const { error: rErr } = await db.from('favours')
    .update({ removed_by: c.userId }).eq('id', favour.id).is('removed_by', null);
  dbFail(rErr);
  return {};
}
