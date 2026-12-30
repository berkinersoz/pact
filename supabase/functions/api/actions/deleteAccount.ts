import { z } from 'zod';
import { db } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail } from '../errors.ts';

export const schema = z.object({});

const BATCH = 1000;
const MAX_ROUNDS = 100;

async function removeBatch(paths: string[]): Promise<void> {
  for (let i = 0; i < paths.length; i += BATCH) {
    const { error } = await db.storage.from('proofs').remove(paths.slice(i, i + BATCH));
    if (error) throw new Error(`storage remove: ${error.message}`);
  }
}

/** Removes every object whose name starts with `prefix` (any depth), until none remain. */
async function removePrefix(prefix: string): Promise<void> {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { data, error } = await db.rpc('storage_object_names', { p_prefix: prefix, p_limit: BATCH });
    if (error) throw new Error(`storage list: ${error.message}`);
    const names = (data as string[] | null) ?? [];
    if (names.length === 0) return;
    await removeBatch(names);
  }
  // Objects that keep reappearing (or a remove that silently does nothing) must not loop forever.
  console.error(`removePrefix: gave up after ${MAX_ROUNDS} rounds for prefix ${prefix}`);
  throw new Error(`storage cleanup did not finish for prefix ${prefix}`);
}

/**
 * Deletes the caller's account. Order is chosen so every step can be retried:
 * own photos (by prefix, any depth) and the partner's photos on doomed pacts first (needs the couple id, which the DB step removes), then the
 * couple data (a no-op once done), then the auth user (deleting an absent user
 * is treated as done).
 */
export async function handler(ctx: Context, _p: z.infer<typeof schema>) {
  if (ctx.coupleId) {
    await removePrefix(`${ctx.coupleId}/${ctx.userId}/`);
    // The partner's photos on the draft/active pacts the DB step deletes would be orphaned.
    const { data, error: pErr } = await db.rpc('open_pact_photo_paths', { p_couple: ctx.coupleId });
    dbFail(pErr);
    await removeBatch((data as string[] | null) ?? []);
  }
  const { error } = await db.rpc('delete_account_data', { p_user: ctx.userId });
  dbFail(error);
  const { error: aErr } = await db.auth.admin.deleteUser(ctx.userId);
  if (aErr && !/not.?found/i.test(aErr.message)) throw new Error(`auth: ${aErr.message}`);
  return {};
}
