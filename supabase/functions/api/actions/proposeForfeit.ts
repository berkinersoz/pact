import { z } from 'zod';
import { MONEY_WORDS } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const schema = z.object({ title: z.string().trim().min(1).max(40) });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (!c.isPremium) throw new ApiError('premium_required', 402, 'Custom forfeits are a Premium feature.');
  if (MONEY_WORDS.test(p.title)) {
    throw new ApiError('invalid_input', 400, 'Forfeits are favours, never money.');
  }
  const { data, error } = await db.from('forfeit_items')
    .insert({ couple_id: c.coupleId, title: p.title, is_preset: false, created_by: c.userId, approved_by: [c.userId] })
    .select('id').single();
  dbFail(error);
  return { itemId: data!.id as string };
}
