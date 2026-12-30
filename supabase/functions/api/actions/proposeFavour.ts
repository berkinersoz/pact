import { z } from 'zod';
import { requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { resolveFavour } from '../favours.ts';
import { favourTitle } from '../schemas.ts';

export const schema = z.object({ title: favourTitle });

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  return { favourId: await resolveFavour(requireCouple(ctx), { title: p.title }) };
}
