import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const schema = z.object({ favourId: z.uuid() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  requireCouple(ctx);
  // Atomic and idempotent in SQL; returns no row for another couple's favour.
  const { data, error } = await db.rpc('approve_favour', { p_favour: p.favourId, p_user: ctx.userId });
  dbFail(error);
  const row = (data as { active: boolean }[] | null)?.[0];
  if (!row) throw new ApiError('not_found', 404, 'No such favour.');
  return { active: row.active };
}
