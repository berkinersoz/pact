import type { QueryKey } from '@tanstack/react-query';
import type { ActionName } from '../api';

// Reads go straight to the tables (RLS limits them to the caller's couple);
// writes go through api() and then invalidate the keys they affect.

export const queryKeys = {
  me: ['me'],
  couple: ['couple'],
  favours: ['favours'],
  habits: ['habits'],
  weeks: ['weeks'],
  dreams: ['dreams'],
  jar: ['jar'],
  invite: ['invite'],
  pendingInvite: ['pendingInvite'],
  pairedSeen: ['pairedSeen'],
} as const satisfies Record<string, QueryKey>;

/** What catching up with the clock can change: a week opens or settles, a habit rests, a Dream takes a step. */
const caughtUp = [queryKeys.habits, queryKeys.weeks, queryKeys.dreams, queryKeys.jar] as const;

/** What each action changes. Check-ins and feelings are read with their week. A key invalidates every query whose key starts with it. */
export const invalidates: Record<ActionName, readonly QueryKey[]> = {
  createCouple: [queryKeys.me, queryKeys.couple],
  acceptInvite: [queryKeys.me, queryKeys.couple, queryKeys.favours, queryKeys.invite, ...caughtUp],
  createInvite: [queryKeys.invite],
  updateMe: [queryKeys.me, queryKeys.couple],
  setSettleSchedule: [queryKeys.couple, ...caughtUp],
  approveFavour: [queryKeys.favours],
  proposeFavour: [queryKeys.favours],
  removeFavour: [queryKeys.favours, ...caughtUp],
  sync: caughtUp,
  createHabit: [queryKeys.favours, ...caughtUp],
  sendHabitOffer: [queryKeys.favours, ...caughtUp],
  sealHabit: [queryKeys.favours, ...caughtUp],
  updateHabit: caughtUp,
  endHabit: caughtUp,
  checkIn: caughtUp,
  undoCheckIn: caughtUp,
  saveDream: [queryKeys.dreams],
  discardDream: [queryKeys.dreams],
  sendDreamOffer: caughtUp,
  agreeDream: caughtUp,
  confirmWeek: caughtUp,
  answerWeek: [queryKeys.weeks],
  markFavourDone: [queryKeys.jar],
  leaveCouple: [queryKeys.me, queryKeys.couple, queryKeys.favours, queryKeys.invite, ...caughtUp],
  deleteAccount: [],
};
