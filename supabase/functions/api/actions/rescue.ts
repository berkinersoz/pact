import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { assertPactOpen, PACT_COLS, photoPathAllowed } from './checkIn.ts';
import type { PactRow } from './checkIn.ts';

export const schema = z.object({
  pactId: z.uuid(),
  act: z.string().trim().min(1).max(140),
  photoPath: z.string().min(1).max(300).optional(),
});

const notAllowed = (msg: string) => new ApiError('rescue_not_allowed', 409, msg);

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (!c.partnerId) throw new ApiError('partner_missing', 409, 'You need a partner first.');
  if (p.photoPath && !photoPathAllowed(p.photoPath, c.coupleId, c.userId)) {
    throw new ApiError('invalid_input', 400, 'That photo is not in your folder.');
  }

  const { data: pact, error } = await db.from('pacts').select(PACT_COLS).eq('id', p.pactId).maybeSingle();
  dbFail(error);
  if (!pact || (pact as PactRow).couple_id !== c.coupleId) throw new ApiError('not_found', 404, 'No such pact.');
  assertPactOpen(pact as PactRow, c.now);

  const { data: habits, error: hErr } = await db.from('habits')
    .select('id, target_per_week').eq('pact_id', p.pactId).eq('user_id', c.partnerId);
  dbFail(hErr);
  const counts = await Promise.all((habits ?? []).map(async (h) => {
    const { count, error: cErr } = await db.from('checkins').select('id', { count: 'exact', head: true }).eq('habit_id', h.id);
    dbFail(cErr);
    return (count ?? 0) >= (h.target_per_week as number);
  }));
  if (counts.length > 0 && counts.every(Boolean)) throw notAllowed('Your partner is already on target.');

  const { data: row, error: iErr } = await db.from('rescues')
    .insert({ pact_id: p.pactId, rescuer_id: c.userId, rescued_id: c.partnerId, act: p.act, photo_path: p.photoPath ?? null })
    .select('id').single();
  if (iErr?.code === '23505') throw notAllowed('Your partner was already rescued this week.');
  dbFail(iErr);
  return { rescueId: row!.id as string };
}
