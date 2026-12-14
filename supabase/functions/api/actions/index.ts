import type { z } from 'zod';
import type { Context } from '../db.ts';
import * as acceptInvite from './acceptInvite.ts';
import * as approveForfeit from './approveForfeit.ts';
import * as checkIn from './checkIn.ts';
import * as confirmSettle from './confirmSettle.ts';
import * as createCouple from './createCouple.ts';
import * as createInvite from './createInvite.ts';
import * as deleteAccount from './deleteAccount.ts';
import * as proposeForfeit from './proposeForfeit.ts';
import * as react from './react.ts';
import * as rescue from './rescue.ts';
import * as saveDraft from './saveDraft.ts';
import * as serveForfeit from './serveForfeit.ts';
import * as setSettleSchedule from './setSettleSchedule.ts';
import * as signPact from './signPact.ts';
import * as startSeason from './startSeason.ts';
import * as undoCheckIn from './undoCheckIn.ts';
import * as vetoForfeit from './vetoForfeit.ts';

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
  approveForfeit,
  proposeForfeit,
  vetoForfeit,
  startSeason,
  saveDraft,
  signPact,
  checkIn,
  undoCheckIn,
  react,
  rescue,
  confirmSettle,
  serveForfeit,
  deleteAccount,
} as Record<string, Action>;
