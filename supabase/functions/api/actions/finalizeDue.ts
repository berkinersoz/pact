import { z } from 'zod';
import { db } from '../db.ts';
import { dbFail } from '../errors.ts';
import { syncCouple } from '../sync.ts';

export const schema = z.object({});

const PAGE = 500;
const AT_ONCE = 10;

/** Cron only (service-role key; see index.ts): brings every couple with something due up to date. */
export async function handler(at: Date) {
  let checked = 0;
  let failed = 0;
  let after = '00000000-0000-0000-0000-000000000000';
  while (true) {
    const { data, error } = await db.rpc('due_couples', { p_now: at.toISOString(), p_after: after, p_limit: PAGE });
    dbFail(error);
    const ids = (data as { couple_id: string }[]).map((c) => c.couple_id);
    for (let i = 0; i < ids.length; i += AT_ONCE) {
      const batch = ids.slice(i, i + AT_ONCE);
      const done = await Promise.allSettled(batch.map((coupleId) => syncCouple({ coupleId, now: at })));
      done.forEach((r, n) => {
        checked++;
        if (r.status === 'rejected') {
          failed++;
          console.error('finalizeDue: couple', batch[n], r.reason);
        }
      });
    }
    if (ids.length < PAGE) return { checked, failed };
    after = ids.at(-1)!;
  }
}
