import { z } from 'zod';
import { LINE_MAX, localDate } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { checkPicture } from '../dreams.ts';
import { dbFail, refuse } from '../errors.ts';
import { pictureColumns } from '../pictures.ts';
import { dreamName, dreamSteps, pictureSchema, text } from '../schemas.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({
  dreamId: z.uuid(),
  /** The open version the caller answers, or null if they saw none. */
  seenOfferId: z.uuid().nullable(),
  name: dreamName,
  picture: pictureSchema,
  steps: dreamSteps,
  note: text(LINE_MAX).optional(),
});

/** Asks the partner to agree, suggests changes, or, by sending the partner's version back, agrees. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  const { data: dream, error: dErr } = await db.from('dreams')
    .select('id').eq('id', p.dreamId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(dErr);
  if (!dream) refuse('not_found');
  await checkPicture(c, p.picture, p.dreamId);
  const { data, error } = await db.rpc('send_dream_offer', {
    p_dream: p.dreamId,
    p_user: c.userId,
    p_seen: p.seenOfferId,
    p_name: p.name,
    p_steps: p.steps,
    p_picture: pictureColumns(p.picture),
    p_note: p.note ?? null,
    p_now: c.now.toISOString(),
    p_day: localDate(c.now, c.timezone),
  });
  dbFail(error);
  const row = (data as { outcome: string; offer_id: string | null }[])[0]!;
  if (row.outcome !== 'sent' && row.outcome !== 'agreed') refuse(row.outcome);
  return { status: row.outcome, offerId: row.offer_id };
}
