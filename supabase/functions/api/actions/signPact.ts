import { z } from 'zod';
import { localDate, validateHabits } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { draftError } from './saveDraft.ts';

export const schema = z.object({ pactId: z.uuid(), revision: z.number().int().optional() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (!c.partnerId) throw new ApiError('partner_missing', 409, 'Your partner has not joined yet.');

  const { data: pact, error } = await db.from('pacts')
    .select('id, week_start, status, revision').eq('id', p.pactId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!pact) throw new ApiError('not_found', 404, 'No such pact.');
  if (pact.status !== 'draft') throw new ApiError('pact_locked', 409, 'This pact is already signed.');
  // The revision the signer saw: if the pact moved on, they must review it again.
  if (p.revision !== undefined && p.revision !== pact.revision) {
    throw new ApiError('pact_locked', 409, 'The pact changed. Review it and sign again.');
  }

  const [commits, habits] = await Promise.all([
    db.from('commitments').select('user_id, forfeit_item_id').eq('pact_id', pact.id),
    db.from('habits').select('user_id, title, target_per_week').eq('pact_id', pact.id).order('position'),
  ]);
  dbFail(commits.error);
  dbFail(habits.error);
  const sides = [c.userId, c.partnerId].map((uid) => ({
    uid,
    forfeit: (commits.data ?? []).find((r) => r.user_id === uid)?.forfeit_item_id as string | null | undefined,
    habits: (habits.data ?? []).filter((h) => h.user_id === uid)
      .map((h) => ({ title: h.title as string, targetPerWeek: h.target_per_week as number })),
  }));
  // An active pact must never lack habits: the settlement would treat that side as delivered.
  if (sides.some((s) => !s.forfeit || s.habits.length < 1)) {
    throw new ApiError('partner_missing', 409, 'You both need habits and a forfeit before signing.');
  }

  // Re-validate against the days left from today (or the week start, if later).
  const today = localDate(c.now, c.timezone);
  const activationDate = today > pact.week_start ? today : (pact.week_start as string);
  const tooHigh = sides
    .map((s) => validateHabits(s.habits, { isPremium: c.isPremium, weekStart: pact.week_start, activationDate }))
    .find((e) => e !== null);
  if (tooHigh) {
    const { error: cErr } = await db.from('pacts').update({ signed_by: [] })
      .eq('id', pact.id).eq('status', 'draft').eq('revision', pact.revision);
    dbFail(cErr);
    throw draftError(tooHigh);
  }

  // The pact row was read before the habits, so the habits validated above are at
  // least as new as `pact.revision`. The function locks the row and signs only if the
  // revision is still that one, so any edit in between makes this a 409.
  const { data: res, error: sErr } = await db.rpc('sign_pact', {
    p_pact: pact.id, p_user: c.userId, p_revision: pact.revision, p_activation: activationDate,
  });
  dbFail(sErr);
  const row = (res as { outcome: string; status: string }[] | null)?.[0];
  switch (row?.outcome) {
    case 'ok':
      return { status: row.status as 'draft' | 'active' };
    case 'changed':
      throw new ApiError('pact_locked', 409, 'The pact changed. Review it and sign again.');
    case 'forfeit_not_active':
      throw new ApiError('forfeit_not_active', 409, 'Both of you need to approve that forfeit first.');
    case 'not_found':
      throw new ApiError('not_found', 404, 'No such pact.');
    default:
      throw new ApiError('pact_locked', 409, 'This pact is already signed.');
  }
}
