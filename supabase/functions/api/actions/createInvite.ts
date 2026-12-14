import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { ApiError, dbFail } from '../errors.ts';

export const schema = z.object({});

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_DAYS = 7;

export function inviteCode(): string {
  // 32 symbols divides 256 evenly, so `byte % 32` is unbiased.
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}

const shape = (code: string, expiresAt: string) => ({
  code,
  url: `https://pact.app/i/${code}`,
  expiresAt: new Date(expiresAt).toISOString(),
});

export async function handler(ctx: Context, _p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  if (c.partnerId) throw new ApiError('couple_full', 409, 'Your couple already has two members.');

  const { data: existing, error } = await db.from('invites')
    .select('code, expires_at')
    .eq('couple_id', c.coupleId).is('used_at', null).gt('expires_at', new Date().toISOString())
    .order('expires_at', { ascending: false }).limit(1).maybeSingle();
  dbFail(error);
  if (existing) return shape(existing.code, existing.expires_at);

  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = inviteCode();
    const { error: iErr } = await db.from('invites')
      .insert({ code, couple_id: c.coupleId, created_by: c.userId, expires_at: expiresAt });
    if (!iErr) return shape(code, expiresAt);
    if (iErr.code !== '23505') dbFail(iErr); // retry only on a code collision
  }
  throw new Error('could not allocate an invite code');
}
