import { z } from 'zod';
import { requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { refuse } from '../errors.ts';
import { leaveCouple } from '../leave.ts';

export const schema = z.object({});

/** Both keep reading what they shared; the partner goes on alone with their habits. */
export async function handler(ctx: Context, _p: z.infer<typeof schema>) {
  if (!(await leaveCouple(requireCouple(ctx)))) refuse('partner_missing');
  return {};
}
