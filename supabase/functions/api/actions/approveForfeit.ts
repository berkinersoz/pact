import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const schema = z.object({ itemId: z.uuid() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  requireCouple(ctx);
  // Atomic and idempotent in SQL; returns no row for another couple's item.
  const { data, error } = await db.rpc('approve_forfeit', { p_item: p.itemId, p_user: ctx.userId });
  dbFail(error);
  const row = (data as { active: boolean }[] | null)?.[0];
  if (!row) throw new ApiError('not_found', 404, 'No such forfeit.');
  return { active: row.active };
}
