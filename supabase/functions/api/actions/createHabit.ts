import { z } from 'zod';
import { MAX_HABITS } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { resolveFavour } from '../favours.ts';
import { clockTime, favourChoice, text, weeklyTarget } from '../schemas.ts';
import { startDay, syncCouple } from '../sync.ts';

export const schema = z.object({
  what: text(),
  cue: text(),
  identity: text(),
  target: weeklyTarget,
  favour: favourChoice.optional(),
  reminderTime: clockTime.optional(),
  countsTowardDream: z.boolean().default(false),
});

/** Alone, a habit starts at once and has no favour. In a couple it waits for the partner's seal. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (c.partnerId && !p.favour) throw new ApiError('invalid_input', 400, 'Choose a favour for this habit.');
  if (!c.partnerId && p.favour) throw new ApiError('invalid_input', 400, 'A favour comes in once your partner joins.');
  await syncCouple(c);

  // Checked again under the lock; this one keeps a refused habit from adding a favour to the menu.
  const { data: used, error: uErr } = await db.rpc('habit_places_used', { p_user: c.userId, p_couple: c.coupleId });
  dbFail(uErr);
  if (used >= MAX_HABITS) refuse('limit_exceeded');

  const { data, error } = await db.rpc('create_habit', {
    p_couple: c.coupleId,
    p_user: c.userId,
    p_what: p.what,
    p_cue: p.cue,
    p_identity: p.identity,
    p_target: p.target,
    p_favour: p.favour ? await resolveFavour(c, p.favour) : null,
    p_reminder: p.reminderTime ?? null,
    p_counts: p.countsTowardDream,
    p_now: c.now.toISOString(),
    p_day: await startDay(c),
  });
  dbFail(error);
  const row = (data as { outcome: string; habit_id: string; offer_id: string | null }[])[0]!;
  if (row.outcome !== 'ok') refuse(row.outcome);
  // A first habit has no week to join yet: open it.
  await syncCouple(c);
  return { habitId: row.habit_id, offerId: row.offer_id, status: row.offer_id ? 'waiting' : 'active' };
}
