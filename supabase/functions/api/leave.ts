import { localDate } from '../../../packages/core/src/index.ts';
import { db } from './db.ts';
import type { CoupleContext } from './db.ts';
import { dbFail } from './errors.ts';
import { startDay, syncCouple } from './sync.ts';

/** Ends the caller's couple and gives the partner a couple of their own. False if there is no partner. */
export async function leaveCouple(c: CoupleContext): Promise<boolean> {
  await syncCouple(c); // a week that is already due still settles as usual
  const { data: next, error } = await db.rpc('leave_couple', {
    p_user: c.userId,
    p_now: c.now.toISOString(),
    p_today: localDate(c.now, c.timezone),
    p_start: await startDay({ ...c, partnerId: null }),
  });
  dbFail(error);
  if (!next) return false;
  await syncCouple({ coupleId: next as string, now: c.now });
  return true;
}
