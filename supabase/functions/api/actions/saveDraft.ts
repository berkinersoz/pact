import { z } from 'zod';
import {
  finalizeDeadline,
  localDate,
  settleOpensAt,
  setupWeekOptions,
  SEASON_WEEKS,
  seasonWeekIndex,
  validateHabits,
} from '../../../../packages/core/src/index.ts';
import type { DraftError } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { isoDate } from '../schemas.ts';

export const habitDraft = z.object({ title: z.string().max(200), targetPerWeek: z.number() });
export const schema = z.object({
  weekStart: isoDate,
  habits: z.array(habitDraft).max(10),
  forfeitItemId: z.uuid(),
});

export function draftError(e: DraftError): ApiError {
  switch (e) {
    case 'limit_exceeded':
      return new ApiError('limit_exceeded', 400, 'Your plan allows fewer habits per week.');
    case 'target_too_high':
      return new ApiError('target_too_high', 400, 'That target is more than the days left this week.');
    default:
      return new ApiError('invalid_input', 400, 'Each habit needs a title (1 to 40 characters) and a target of 1 to 7.');
  }
}

/** Either partner: creates the draft pact for the week or replaces the caller's side of it. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (!c.partnerId) throw new ApiError('partner_missing', 409, 'Your partner has not joined yet.');

  const { data: couple, error: cErr } = await db.from('couples')
    .select('settle_weekday, settle_time').eq('id', c.coupleId).single();
  dbFail(cErr);
  const { data: pacts, error: pErr } = await db.from('pacts')
    .select('id, week_start, status').eq('couple_id', c.coupleId);
  dbFail(pErr);
  const today = localDate(c.now, c.timezone);
  let pact = (pacts ?? []).find((r) => r.week_start === p.weekStart);

  if (pact && pact.status !== 'draft') throw new ApiError('pact_locked', 409, 'This pact is already signed.');

  const { data: season, error: sErr } = await db.from('seasons')
    .select('id, first_week_start').eq('couple_id', c.coupleId).eq('status', 'active').maybeSingle();
  dbFail(sErr);
  if (!season) throw new ApiError('no_active_season', 409, 'Start a Dream first.');
  // Ruling R13: the week must fall inside the Dream's 8 weeks.
  const first = season.first_week_start as string;
  if (p.weekStart < first || seasonWeekIndex(first, p.weekStart) > SEASON_WEEKS) {
    throw new ApiError('date_out_of_range', 400, 'That week is outside your Dream season.');
  }
  if (!pact) {
    const options = setupWeekOptions(today, couple!.settle_weekday, (pacts ?? []).map((r) => r.week_start as string));
    if (!options.includes(p.weekStart)) throw new ApiError('date_out_of_range', 400, 'Pick one of the weeks on offer.');
  }

  // Validate against the days left when the pact could activate (today at the earliest).
  const activationDate = today > p.weekStart ? today : p.weekStart;
  const bad = validateHabits(p.habits, { isPremium: c.isPremium, weekStart: p.weekStart, activationDate });
  if (bad) throw draftError(bad);

  const { data: forfeit, error: fErr } = await db.from('active_forfeits')
    .select('id').eq('id', p.forfeitItemId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(fErr);
  if (!forfeit) throw new ApiError('forfeit_not_active', 409, 'Both of you need to approve that forfeit first.');

  if (!pact) {
    const time = String(couple!.settle_time).slice(0, 5);
    const { data: created, error } = await db.from('pacts').insert({
      couple_id: c.coupleId,
      season_id: season.id,
      week_start: p.weekStart,
      status: 'draft',
      settle_opens_at: settleOpensAt(p.weekStart, c.timezone, time).toISOString(),
      finalize_at: finalizeDeadline(p.weekStart, c.timezone, time).toISOString(),
    }).select('id, week_start, status').single();
    if (error?.code === '23P01') throw new ApiError('date_out_of_range', 409, 'That week overlaps another pact.');
    if (error?.code === '23505') {
      // The partner created it a moment ago: use theirs.
      const { data: again, error: aErr } = await db.from('pacts')
        .select('id, week_start, status').eq('couple_id', c.coupleId).eq('week_start', p.weekStart).single();
      dbFail(aErr);
      pact = again!;
      if (pact.status !== 'draft') throw new ApiError('pact_locked', 409, 'This pact is already signed.');
    } else {
      dbFail(error);
      pact = created!;
    }
  }

  // One transaction under the pact row lock: status check, habits, commitment,
  // revision bump and signature reset.
  const { data: outcome, error: rErr } = await db.rpc('save_draft', {
    p_pact: pact.id,
    p_user: c.userId,
    p_forfeit: p.forfeitItemId,
    p_habits: p.habits.map((h) => ({ title: h.title.trim(), target_per_week: h.targetPerWeek })),
  });
  dbFail(rErr);
  if (outcome === 'locked') throw new ApiError('pact_locked', 409, 'This pact is already signed.');
  if (outcome === 'forfeit_not_active') {
    throw new ApiError('forfeit_not_active', 409, 'Both of you need to approve that forfeit first.');
  }
  if (outcome !== 'ok') throw new ApiError('not_found', 404, 'No such pact.');
  return { pactId: pact.id as string };
}
