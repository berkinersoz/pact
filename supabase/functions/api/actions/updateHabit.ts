import { z } from 'zod';
import { localDate } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { clockTime, text } from '../schemas.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({
  habitId: z.uuid(),
  what: text().optional(),
  cue: text().optional(),
  identity: text().optional(),
  reminderTime: clockTime.nullable().optional(),
  countsTowardDream: z.boolean().optional(),
});

/** The owner's changes that need no seal. Target and favour go through sendHabitOffer. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  await syncCouple(c);
  // JSON drops the keys that are undefined, so only what changes is sent.
  const { data: outcome, error } = await db.rpc('update_habit', {
    p_habit: p.habitId,
    p_user: c.userId,
    p_changes: {
      what: p.what, cue: p.cue, identity: p.identity, reminder_time: p.reminderTime, counts_toward_dream: p.countsTowardDream,
    },
    p_day: localDate(c.now, c.timezone),
  });
  dbFail(error);
  if (outcome === 'answer_first') throw new ApiError('invalid_input', 400, "Answer your partner's suggestion first.");
  if (outcome !== 'ok') refuse(outcome);
  return {};
}
