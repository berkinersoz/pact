import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail, refuse } from '../errors.ts';
import { finalizeWeek, previewWeek, weekResult } from '../settle.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({ weekId: z.uuid() });

/** Confirms the week. The first partner sees how it stands; the second makes it final. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  const { data: outcome, error } = await db.rpc('confirm_week', {
    p_week: p.weekId, p_user: c.userId, p_now: c.now.toISOString(),
  });
  dbFail(error);
  if (outcome !== 'ok') refuse(outcome);
  await finalizeWeek(p.weekId, c.now);
  const { data: week, error: wErr } = await db.from('weeks').select('status').eq('id', p.weekId).single();
  dbFail(wErr);
  const final = week!.status === 'final';
  return { final, result: final ? await weekResult(p.weekId) : await previewWeek(p.weekId) };
}
