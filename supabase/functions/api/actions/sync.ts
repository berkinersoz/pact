import { z } from 'zod';
import { requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({});

/** Brings the couple up to now. The app calls it when it opens, before reading. */
export async function handler(ctx: Context, _p: z.infer<typeof schema>) {
  await syncCouple(requireCouple(ctx));
  return {};
}
