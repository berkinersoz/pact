import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({ favourId: z.uuid() });

/** Takes a favour off the menu for good. Weeks that have begun keep it, and so does the Jar. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  const { data: favour, error } = await db.from('favours')
    .select('id').eq('id', p.favourId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!favour) throw new ApiError('not_found', 404, 'No such favour.');
  const { error: rErr } = await db.from('favours')
    .update({ removed_by: c.userId }).eq('id', favour.id).is('removed_by', null);
  dbFail(rErr);
  return {};
}
