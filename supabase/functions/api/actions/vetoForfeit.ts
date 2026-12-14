import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const schema = z.object({ itemId: z.uuid() });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const { data: item, error } = await db.from('forfeit_items')
    .select('id, vetoed_by').eq('id', p.itemId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!item) throw new ApiError('not_found', 404, 'No such forfeit.');

  if (!item.vetoed_by) {
    const { error: vErr } = await db.from('forfeit_items')
      .update({ vetoed_by: c.userId }).eq('id', item.id).is('vetoed_by', null);
    dbFail(vErr);
  }

  // Clear it from any draft pact's commitments and reset that pact's signatures.
  // Active and settled pacts keep it for that week.
  const { data: drafts, error: dErr } = await db.from('pacts')
    .select('id').eq('couple_id', c.coupleId).eq('status', 'draft');
  dbFail(dErr);
  const draftIds = (drafts ?? []).map((d) => d.id as string);
  if (draftIds.length) {
    const { data: cleared, error: cErr } = await db.from('commitments')
      .update({ forfeit_item_id: null }).eq('forfeit_item_id', item.id).in('pact_id', draftIds)
      .select('pact_id');
    dbFail(cErr);
    const touched = [...new Set((cleared ?? []).map((r) => r.pact_id as string))];
    if (touched.length) {
      const { error: sErr } = await db.from('pacts').update({ signed_by: [] }).in('id', touched);
      dbFail(sErr);
    }
  }
  return {};
}
