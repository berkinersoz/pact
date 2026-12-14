import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { finalizePact, previewPact, storedResults } from '../settle.ts';

export const schema = z.object({ pactId: z.uuid() });

/** Either partner, once settle-up has opened. Finalises when both have confirmed
 *  (or the deadline has passed). Returns the settlement for the reveal screen. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (!c.partnerId) throw new ApiError('partner_missing', 409, 'You need a partner first.');

  const { data: pact, error } = await db.from('pacts')
    .select('id, status, settle_opens_at, finalize_at').eq('id', p.pactId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!pact) throw new ApiError('not_found', 404, 'No such pact.');
  if (pact.status === 'draft') throw new ApiError('pact_locked', 409, 'This pact is not signed yet.');
  if (pact.status === 'settled') return { finalized: true, preview: await storedResults(pact.id) };
  if (c.now.getTime() < Date.parse(pact.settle_opens_at)) {
    throw new ApiError('settle_not_open', 409, 'Settle-up has not opened yet.');
  }

  const { data: confirmed, error: cErr } = await db.rpc('confirm_settle', { p_pact: pact.id, p_user: c.userId });
  dbFail(cErr);
  const by = (confirmed ?? null) as string[] | null;
  if (!by) {
    // Settled (or reopened as a draft, which cannot happen) since the read above.
    return { finalized: true, preview: await storedResults(pact.id) };
  }
  const both = by.includes(c.userId) && by.includes(c.partnerId);
  if (both || c.now.getTime() >= Date.parse(pact.finalize_at)) {
    const applied = await finalizePact(pact.id, c.now);
    // null: the partner's request finalised it a moment ago; show what was stored.
    return { finalized: true, preview: applied ?? await storedResults(pact.id) };
  }
  return { finalized: false, preview: await previewPact(pact.id) };
}
