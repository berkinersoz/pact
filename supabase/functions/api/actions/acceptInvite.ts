import { z } from 'zod';
import { localDate, weekStartFor } from '../../../../packages/core/src/index.ts';
import { db } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail, refuse } from '../errors.ts';
import { displayName } from '../schemas.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({
  code: z.string().trim().min(1).max(32).transform((s) => s.toUpperCase()),
  displayName,
});

/** Joins the inviter's couple. Someone who had started on their own brings their habits along. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const { data: invite, error } = await db.from('invites')
    .select('couple_id, couples!inner(timezone, settle_weekday)').eq('code', p.code).is('couples.ended_at', null).maybeSingle();
  dbFail(error);
  if (!invite) refuse('not_found');
  const coupleId = invite!.couple_id as string;
  const s = invite!.couples as unknown as { timezone: string; settle_weekday: number };

  // Weeks that ended while either of them was on their own are settled that way.
  await syncCouple({ coupleId, now: ctx.now });
  if (ctx.coupleId && ctx.coupleId !== coupleId) await syncCouple({ coupleId: ctx.coupleId, now: ctx.now });

  const today = localDate(ctx.now, s.timezone);
  const { data: outcome, error: jErr } = await db.rpc('join_couple', {
    p_user: ctx.userId,
    p_name: p.displayName,
    p_code: p.code,
    p_now: ctx.now.toISOString(),
    p_today: today,
    p_week_start: weekStartFor(today, s.settle_weekday),
  });
  dbFail(jErr);
  if (outcome !== 'ok') refuse(outcome);
  await syncCouple({ coupleId, now: ctx.now });
  return { coupleId };
}
