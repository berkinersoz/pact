import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail, refuse } from '../errors.ts';

export const schema = z.object({ dreamId: z.uuid() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { data: outcome, error } = await db.rpc('discard_dream', { p_dream: p.dreamId, p_user: c.userId });
  dbFail(error);
  if (outcome !== 'ok') refuse(outcome);
  return {};
}
