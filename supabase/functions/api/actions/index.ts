import type { z } from 'zod';
import type { Context } from '../db.ts';
import * as acceptInvite from './acceptInvite.ts';
import * as createCouple from './createCouple.ts';
import * as createInvite from './createInvite.ts';
import * as setSettleSchedule from './setSettleSchedule.ts';

export type Action<S extends z.ZodType = z.ZodType> = {
  schema: S;
  handler: (ctx: Context, params: z.infer<S>) => Promise<unknown>;
};

/** The action registry. Later tasks add one line per action. */
export const actions: Record<string, Action> = {
  createCouple,
  createInvite,
  acceptInvite,
  setSettleSchedule,
} as Record<string, Action>;
