import { z } from 'zod';
import { db, requireCouple } from '../db.ts';
import type { Context } from '../db.ts';
import { dbFail } from '../errors.ts';
import { clockTime, displayName } from '../schemas.ts';

export const schema = z.object({
  displayName: displayName.optional(),
  reminderTime: clockTime.optional(),
  notify: z.strictObject({
    habits: z.boolean(),
    checkins: z.boolean(),
    favours: z.boolean(),
    weeks: z.boolean(),
  }).optional(),
});

export async function handler(ctx: Context, p: z.infer<typeof schema>) {
  const c = requireCouple(ctx);
  const changes = {
    ...(p.displayName === undefined ? {} : { display_name: p.displayName }),
    ...(p.reminderTime === undefined ? {} : { reminder_time: p.reminderTime }),
    ...(p.notify === undefined ? {} : { notify: p.notify }),
  };
  if (Object.keys(changes).length > 0) {
    const { error } = await db.from('members').update(changes).eq('user_id', c.userId);
    dbFail(error);
  }
  return {};
}
