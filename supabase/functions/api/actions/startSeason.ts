import { z } from 'zod';
import {
  DEFAULT_STAMPS_NEEDED,
  localDate,
  setupWeekOptions,
  validateDream,
} from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { isoDate } from '../schemas.ts';

export const schema = z.object({
  dreamTitle: z.string(),
  stampsNeeded: z.number().optional(),
  firstWeekStart: isoDate,
});

/** Either partner. One active Dream per couple. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const stamps = p.stampsNeeded ?? DEFAULT_STAMPS_NEEDED;
  if (validateDream(p.dreamTitle, stamps)) {
    throw new ApiError('invalid_input', 400, 'Dream needs a title of 1 to 60 characters and 4 to 8 stamps.');
  }

  const [couple, pacts, active] = await Promise.all([
    db.from('couples').select('settle_weekday').eq('id', c.coupleId).single(),
    db.from('pacts').select('week_start').eq('couple_id', c.coupleId),
    db.from('seasons').select('id').eq('couple_id', c.coupleId).eq('status', 'active').maybeSingle(),
  ]);
  dbFail(couple.error);
  dbFail(pacts.error);
  dbFail(active.error);
  const exists = new ApiError('limit_exceeded', 409, 'You already have an active Dream.');
  if (active.data) throw exists;

  const options = setupWeekOptions(
    localDate(c.now, c.timezone),
    couple.data!.settle_weekday,
    (pacts.data ?? []).map((r) => r.week_start as string),
  );
  if (!options.includes(p.firstWeekStart)) {
    throw new ApiError('date_out_of_range', 400, 'Pick one of the weeks on offer.');
  }

  const { data, error } = await db.from('seasons')
    .insert({
      couple_id: c.coupleId,
      dream_title: p.dreamTitle.trim(),
      stamps_needed: stamps,
      first_week_start: p.firstWeekStart,
    })
    .select('id').single();
  if (error?.code === '23505') throw exists; // lost a race for the one-active-season index
  dbFail(error);
  return { seasonId: data!.id as string };
}
