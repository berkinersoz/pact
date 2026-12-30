import type { z } from 'zod';
import type { Context } from '../db.ts';
import * as acceptInvite from './acceptInvite.ts';
import * as agreeDream from './agreeDream.ts';
import * as answerWeek from './answerWeek.ts';
import * as approveFavour from './approveFavour.ts';
import * as checkIn from './checkIn.ts';
import * as confirmWeek from './confirmWeek.ts';
import * as createCouple from './createCouple.ts';
import * as createHabit from './createHabit.ts';
import * as createInvite from './createInvite.ts';
import * as deleteAccount from './deleteAccount.ts';
import * as discardDream from './discardDream.ts';
import * as endHabit from './endHabit.ts';
import * as leaveCouple from './leaveCouple.ts';
import * as markFavourDone from './markFavourDone.ts';
import * as proposeFavour from './proposeFavour.ts';
import * as react from './react.ts';
import * as removeFavour from './removeFavour.ts';
import * as saveDream from './saveDream.ts';
import * as sealHabit from './sealHabit.ts';
import * as sendDreamOffer from './sendDreamOffer.ts';
import * as sendHabitOffer from './sendHabitOffer.ts';
import * as setSettleSchedule from './setSettleSchedule.ts';
import * as sync from './sync.ts';
import * as undoCheckIn from './undoCheckIn.ts';
import * as updateHabit from './updateHabit.ts';
import * as updateMe from './updateMe.ts';

export type Action<S extends z.ZodType = z.ZodType> = {
  schema: S;
  handler: (ctx: Context, params: z.infer<S>) => Promise<unknown>;
};

/** The action registry: one line per action. */
export const actions: Record<string, Action> = {
  createCouple,
  createInvite,
  acceptInvite,
  updateMe,
  setSettleSchedule,
  approveFavour,
  proposeFavour,
  removeFavour,
  sync,
  createHabit,
  sendHabitOffer,
  sealHabit,
  updateHabit,
  endHabit,
  checkIn,
  undoCheckIn,
  react,
  saveDream,
  discardDream,
  sendDreamOffer,
  agreeDream,
  confirmWeek,
  answerWeek,
  markFavourDone,
  leaveCouple,
  deleteAccount,
} as Record<string, Action>;
