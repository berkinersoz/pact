import { z } from 'zod';
import { db } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail } from '../errors.ts';

export const schema = z.object({});

const PAGE = 100;

/** Removes every object under `prefix/` (one level of files), paginating until empty. */
async function removeFolder(prefix: string): Promise<void> {
  for (;;) {
    const { data, error } = await db.storage.from('proofs').list(prefix, { limit: PAGE });
    if (error) throw new Error(`storage list: ${error.message}`);
    const files = (data ?? []).filter((o) => o.id);
    if (files.length === 0) return;
    const { error: rErr } = await db.storage.from('proofs').remove(files.map((o) => `${prefix}/${o.name}`));
    if (rErr) throw new Error(`storage remove: ${rErr.message}`);
    if ((data ?? []).length < PAGE) return;
  }
}

/**
 * Deletes the caller's account. Order is chosen so every step can be retried:
 * photos first (needs the couple id, which the DB step removes), then the
 * couple data (a no-op once done), then the auth user (deleting an absent user
 * is treated as done).
 */
export async function handler(ctx: Context, _p: z.infer<typeof schema>) {
  if (ctx.coupleId) await removeFolder(`${ctx.coupleId}/${ctx.userId}`);
  const { error } = await db.rpc('delete_account_data', { p_user: ctx.userId });
  dbFail(error);
  const { error: aErr } = await db.auth.admin.deleteUser(ctx.userId);
  if (aErr && !/not.?found/i.test(aErr.message)) throw new Error(`auth: ${aErr.message}`);
  return {};
}
