import { z } from 'zod';
import { LINE_MAX } from '../../../../packages/core/src/index.ts';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail, refuse } from '../errors.ts';
import { photoPathAllowed } from '../pictures.ts';
import { text } from '../schemas.ts';

export const schema = z.object({
  entryId: z.uuid(),
  photoPath: z.string().min(1).max(300).optional(),
  memory: text(LINE_MAX).optional(),
});

/** The one who received the favour marks it done; a photo and a memory can be added then or later. */
export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (p.photoPath && !photoPathAllowed(p.photoPath, c.coupleId, c.userId)) {
    throw new ApiError('invalid_input', 400, 'That photo is not in your folder.');
  }
  const { data, error } = await db.rpc('mark_favour_done', {
    p_entry: p.entryId, p_user: c.userId, p_photo: p.photoPath ?? null, p_memory: p.memory ?? null, p_now: c.now.toISOString(),
  });
  dbFail(error);
  const row = (data as { outcome: string; replaced_photo: string | null }[])[0]!;
  if (row.outcome !== 'ok') refuse(row.outcome);
  if (row.replaced_photo) {
    const { error: rErr } = await db.storage.from('proofs').remove([row.replaced_photo]);
    if (rErr) console.error('photo cleanup did not work', rErr.message);
  }
  return {};
}
