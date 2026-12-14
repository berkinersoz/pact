import { z } from 'zod';
import { DEFAULT_SCHEDULE, FORFEIT_PRESETS } from '../../../../packages/core/src/index.ts';
import { db } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { displayName, scheduleSchema, timezone } from '../schemas.ts';

export const schema = z.object({
  timezone,
  displayName,
  schedule: scheduleSchema.optional(),
});

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  if (ctx.coupleId) throw new ApiError('already_in_couple', 409, 'You are already in a couple.');
  const schedule = p.schedule ?? DEFAULT_SCHEDULE;

  const { data: couple, error } = await db.from('couples')
    .insert({ timezone: p.timezone, settle_weekday: schedule.weekday, settle_time: schedule.time })
    .select('id').single();
  dbFail(error);
  const coupleId: string = couple!.id;

  // Seed the menu first and undo everything on any later failure, so a failed
  // step never leaves a member stuck in an empty couple.
  const undo = () => db.from('couples').delete().eq('id', coupleId);
  const { error: fErr } = await db.from('forfeit_items').insert(
    FORFEIT_PRESETS.map((title) => ({ couple_id: coupleId, title, is_preset: true, approved_by: [] })),
  );
  if (fErr) {
    await undo();
    dbFail(fErr);
  }

  const { error: mErr } = await db.from('members')
    .insert({ user_id: ctx.userId, couple_id: coupleId, display_name: p.displayName });
  if (mErr) {
    // Lost a race with another createCouple/acceptInvite for this user.
    await undo();
    if (mErr.code === '23505') throw new ApiError('already_in_couple', 409, 'You are already in a couple.');
    dbFail(mErr);
  }
  return { coupleId };
}
