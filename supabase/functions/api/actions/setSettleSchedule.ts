import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail } from '../errors.ts';
import { scheduleSchema } from '../schemas.ts';

export const schema = scheduleSchema;

/** Either partner. Only updates the couple: existing pacts keep their stored times. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { error } = await db.from('couples')
    .update({ settle_weekday: p.weekday, settle_time: p.time })
    .eq('id', c.coupleId);
  dbFail(error);
  return { schedule: { weekday: p.weekday, time: p.time } };
}
