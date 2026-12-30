import { z } from 'zod';
import { db } from '../db.ts';
import type { Context, CoupleContext } from '../db.ts';
import { dbFail } from '../errors.ts';
import { leaveCouple } from '../leave.ts';

export const schema = z.object({});

const BATCH = 1000;
const MAX_ROUNDS = 100;

/** Removes every photo the person uploaded, in any couple, until none remain. */
async function removePhotos(userId: string): Promise<void> {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { data, error } = await db.rpc('user_photo_names', { p_user: userId, p_limit: BATCH });
    dbFail(error);
    const names = (data as string[] | null) ?? [];
    if (names.length === 0) return;
    const { error: rErr } = await db.storage.from('proofs').remove(names);
    if (rErr) throw new Error(`storage remove: ${rErr.message}`);
  }
  // A remove that silently does nothing must not loop forever.
  throw new Error('photo cleanup did not finish');
}

/**
 * Deletes the caller's account. Leaving comes first, so nothing new can be uploaded to the shared
 * folder; the auth user goes last and takes the person's own rows along. Every step can be repeated,
 * so a try that stopped halfway can simply be made again.
 */
export async function handler(ctx: Context, _p: z.infer<typeof schema>) {
  if (ctx.coupleId && ctx.partnerId) await leaveCouple(ctx as CoupleContext);
  const { error } = await db.rpc('forget_person', { p_user: ctx.userId });
  dbFail(error);
  await removePhotos(ctx.userId);
  const { error: aErr } = await db.auth.admin.deleteUser(ctx.userId);
  if (aErr && !/not.?found/i.test(aErr.message)) throw new Error(`auth: ${aErr.message}`);
  return {};
}
