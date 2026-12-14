import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const schema = z.object({ pactId: z.uuid() });

/** The receiver (the partner of the one who owes) marks the forfeit served. Idempotent. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { data: pact, error } = await db.from('pacts')
    .select('id').eq('id', p.pactId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!pact) throw new ApiError('not_found', 404, 'No such pact.');

  const { data: rows, error: rErr } = await db.from('week_results')
    .select('user_id, forfeit_status').eq('pact_id', pact.id).in('forfeit_status', ['owed', 'served']);
  dbFail(rErr);
  const theirs = c.partnerId ? (rows ?? []).find((r) => r.user_id === c.partnerId) : undefined;
  if (!theirs) {
    if ((rows ?? []).some((r) => r.user_id === c.userId)) {
      throw new ApiError('not_your_habit', 403, 'Your partner marks your forfeit as served.');
    }
    throw new ApiError('not_found', 404, 'Nothing is owed to you this week.');
  }
  if (theirs.forfeit_status === 'owed') {
    const { error: uErr } = await db.from('week_results')
      .update({ forfeit_status: 'served', served_at: c.now.toISOString() })
      .eq('pact_id', pact.id).eq('user_id', c.partnerId!).eq('forfeit_status', 'owed');
    dbFail(uErr);
  }
  return {};
}
