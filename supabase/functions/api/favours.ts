import { db } from './db.ts';
import type { CoupleContext } from './db.ts';
import { ApiError, dbFail } from './errors.ts';

export type FavourChoice = { id: string } | { title: string };

/**
 * The id of a favour the couple can use: an existing one, or a new one written by the caller
 * (approved by them; the partner approves it by sealing the habit). Writing a title that is
 * already on the menu picks that favour.
 */
export async function resolveFavour(c: CoupleContext, f: FavourChoice): Promise<string> {
  if ('id' in f) {
    const { data, error } = await db.from('favours')
      .select('id, removed_by').eq('id', f.id).eq('couple_id', c.coupleId).maybeSingle();
    dbFail(error);
    if (!data) throw new ApiError('not_found', 404, 'No such favour.');
    if (data.removed_by) throw new ApiError('favour_not_active', 409, 'That favour is no longer on the menu.');
    return data.id as string;
  }

  const { data: menu, error: mErr } = await db.from('favours')
    .select('id, title').eq('couple_id', c.coupleId).is('removed_by', null);
  dbFail(mErr);
  const same = (menu ?? []).find((m) => (m.title as string).toLowerCase() === f.title.toLowerCase());
  if (same) {
    const { error } = await db.rpc('approve_favour', { p_favour: same.id, p_user: c.userId });
    dbFail(error);
    return same.id as string;
  }

  const { data, error } = await db.from('favours')
    .insert({ couple_id: c.coupleId, title: f.title, is_preset: false, created_by: c.userId, approved_by: [c.userId] })
    .select('id').single();
  dbFail(error);
  return data!.id as string;
}
