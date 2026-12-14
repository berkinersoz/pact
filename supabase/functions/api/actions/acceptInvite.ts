import { z } from 'zod';
import { db } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';
import { displayName } from '../schemas.ts';

export const schema = z.object({
  code: z.string().trim().min(1).max(32).transform((s) => s.toUpperCase()),
  displayName,
});

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const { data: invite, error } = await db.from('invites')
    .select('code, couple_id, created_by, expires_at, used_at').eq('code', p.code).maybeSingle();
  dbFail(error);
  if (!invite) throw new ApiError('not_found', 404, 'No invite with that code.');
  if (invite.created_by === ctx.userId || invite.couple_id === ctx.coupleId) {
    throw new ApiError('own_invite', 409, 'That is your own invite. Send it to your partner.');
  }
  // A caller alone in their own couple (they tapped "create" too) may join;
  // a caller whose couple has a partner may not.
  if (ctx.coupleId && ctx.partnerId) throw new ApiError('already_in_couple', 409, 'You are already in a couple.');
  if (invite.used_at) throw new ApiError('invite_used', 410, 'That invite has already been used.');
  if (Date.parse(invite.expires_at) <= Date.now()) throw new ApiError('invite_expired', 410, 'That invite has expired.');

  const { count, error: cErr } = await db.from('members')
    .select('user_id', { count: 'exact', head: true }).eq('couple_id', invite.couple_id);
  dbFail(cErr);
  if ((count ?? 0) >= 2) throw new ApiError('couple_full', 409, 'That couple already has two members.');

  // Claim the invite atomically: only one concurrent accept can win.
  const { data: claimed, error: uErr } = await db.from('invites')
    .update({ used_at: new Date().toISOString() })
    .eq('code', invite.code).is('used_at', null).select('code');
  dbFail(uErr);
  if (!claimed?.length) throw new ApiError('invite_used', 410, 'That invite has already been used.');

  // Joining moves the caller's membership row (solo callers leave their empty
  // couple behind) so there is never a moment without a membership.
  const soloCoupleId = ctx.coupleId;
  const { data: moved, error: mErr } = soloCoupleId
    ? await db.from('members').update({ couple_id: invite.couple_id, display_name: p.displayName })
      .eq('user_id', ctx.userId).eq('couple_id', soloCoupleId).select('user_id')
    : await db.from('members')
      .insert({ user_id: ctx.userId, couple_id: invite.couple_id, display_name: p.displayName }).select('user_id');
  if (mErr) {
    // Release the invite so it is not burned by a failed join.
    await db.from('invites').update({ used_at: null }).eq('code', invite.code);
    if (mErr.message.includes('couple_full')) {
      throw new ApiError('couple_full', 409, 'That couple already has two members.');
    }
    if (mErr.code === '23505') throw new ApiError('already_in_couple', 409, 'You are already in a couple.');
    dbFail(mErr);
  }
  if (moved?.length !== 1) {
    await db.from('invites').update({ used_at: null }).eq('code', invite.code);
    throw new ApiError('internal', 500, 'Could not join the couple.');
  }
  if (soloCoupleId) {
    // One guarded statement: deletes the abandoned couple (cascade) only if it has no members.
    const { error: dErr } = await db.rpc('delete_couple_if_empty', { p_couple: soloCoupleId });
    dbFail(dErr);
  }
  return { coupleId: invite.couple_id as string };
}
