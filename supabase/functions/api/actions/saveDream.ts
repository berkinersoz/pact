import { z } from 'zod';
import { STEPS_DEFAULT } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { checkPicture } from '../dreams.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { pictureColumns } from '../pictures.ts';
import { dreamName, dreamSteps, pictureSchema } from '../schemas.ts';

export const schema = z.object({
  dreamId: z.uuid().optional(),
  name: dreamName.optional(),
  picture: pictureSchema.optional(),
  steps: dreamSteps.optional(),
});

/** Saves a Dream, or edits one. Once it is running, the steps change through sendDreamOffer only. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (!p.dreamId && !p.name) throw new ApiError('invalid_input', 400, 'Give your Dream a name.');
  if (p.picture) await checkPicture(c, p.picture, p.dreamId);
  const values = {
    ...(p.name === undefined ? {} : { name: p.name }),
    ...(p.picture === undefined ? {} : pictureColumns(p.picture)),
    ...(p.steps === undefined ? {} : { steps: p.steps }),
  };

  if (!p.dreamId) {
    const { data, error } = await db.from('dreams')
      .insert({ steps: STEPS_DEFAULT, ...values, couple_id: c.coupleId, created_by: c.userId }).select('id').single();
    dbFail(error);
    return { dreamId: data!.id as string };
  }

  const { data: dream, error } = await db.from('dreams')
    .select('status').eq('id', p.dreamId).eq('couple_id', c.coupleId).maybeSingle();
  dbFail(error);
  if (!dream || dream.status === 'arrived' || dream.status === 'stopped') refuse('not_found');
  if (dream!.status === 'waiting') throw new ApiError('invalid_input', 400, 'Send your partner a new version instead.');
  if (dream!.status === 'active' && p.steps !== undefined) {
    throw new ApiError('invalid_input', 400, 'You both need to agree on the number of steps.');
  }
  if (Object.keys(values).length > 0) {
    // Only if nothing happened to it in the meantime.
    const { data: saved, error: uErr } = await db.from('dreams')
      .update(values).eq('id', p.dreamId).eq('status', dream!.status).select('id');
    dbFail(uErr);
    if (saved!.length === 0) refuse('changed');
  }
  return { dreamId: p.dreamId };
}
