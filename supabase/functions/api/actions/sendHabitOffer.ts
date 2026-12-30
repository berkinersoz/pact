import { z } from 'zod';
import { LINE_MAX } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { resolveFavour } from '../favours.ts';
import { favourChoice, text, weeklyTarget } from '../schemas.ts';
import { startDay, syncCouple } from '../sync.ts';

export const schema = z.object({
  habitId: z.uuid(),
  /** The open offer the caller answers, or null if they saw none. */
  seenOfferId: z.uuid().nullable(),
  target: weeklyTarget,
  cue: text(),
  favour: favourChoice.nullish(),
  note: text(LINE_MAX).optional(),
});

/** Asks for the partner's seal, suggests a change, or, by sending the partner's version back, seals it. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (c.partnerId && !p.favour) throw new ApiError('invalid_input', 400, 'Choose a favour for this habit.');
  if (!c.partnerId && p.favour) throw new ApiError('invalid_input', 400, 'A favour comes in once your partner joins.');
  await syncCouple(c);

  // Checked again under the lock; this one keeps a refused offer from adding a favour to the menu.
  const [habit, open] = await Promise.all([
    db.from('habits').select('user_id, status, sealed').eq('id', p.habitId).eq('couple_id', c.coupleId).maybeSingle(),
    db.from('habit_offers').select('id').eq('habit_id', p.habitId).eq('status', 'open').maybeSingle(),
  ]);
  dbFail(habit.error);
  dbFail(open.error);
  if (!habit.data) refuse('not_found');
  const { user_id, status, sealed } = habit.data!;
  if (user_id !== c.userId && !open.data && (status === 'resting' || !sealed)) refuse('not_your_habit');
  if ((open.data?.id ?? null) !== p.seenOfferId) refuse('changed');

  const { data, error } = await db.rpc('send_habit_offer', {
    p_habit: p.habitId,
    p_user: c.userId,
    p_seen: p.seenOfferId,
    p_target: p.target,
    p_cue: p.cue,
    p_favour: p.favour ? await resolveFavour(c, p.favour) : null,
    p_note: p.note ?? null,
    p_now: c.now.toISOString(),
    p_day: await startDay(c),
  });
  dbFail(error);
  const row = (data as { outcome: string; offer_id: string | null }[])[0]!;
  if (row.outcome !== 'sent' && row.outcome !== 'sealed') refuse(row.outcome);
  await syncCouple(c);
  return { status: row.outcome, offerId: row.offer_id };
}
