import { z } from 'zod';
import { db } from '../db.ts';
import { dbFail } from '../errors.ts';
import { finalizePact, recomputeSeason } from '../settle.ts';

export const schema = z.object({});

const BATCH = 10;
const PAGE = 500;

/** All ids matching `query`, paged by id (PostgREST caps each response). */
async function allIds(table: string, filter: (q: any) => any): Promise<string[]> {
  const ids: string[] = [];
  for (;;) {
    let q = filter(db.from(table).select('id')).order('id').limit(PAGE);
    if (ids.length) q = q.gt('id', ids[ids.length - 1]);
    const { data, error } = await q;
    dbFail(error);
    ids.push(...(data ?? []).map((r: { id: string }) => r.id));
    if ((data ?? []).length < PAGE) return ids;
  }
}

async function inBatches<T>(items: T[], fn: (t: T) => Promise<unknown>): Promise<number> {
  let failed = 0;
  for (let i = 0; i < items.length; i += BATCH) {
    const out = await Promise.allSettled(items.slice(i, i + BATCH).map(fn));
    for (const o of out) {
      if (o.status === 'rejected') {
        failed++;
        console.error(o.reason);
      }
    }
  }
  return failed;
}

/** Cron only (service-role key; see index.ts). Finalises every active pact past its
 *  deadline, closes drafts past theirs with no results, and recomputes every active
 *  season so weeks with no pact still count toward the 8. One failure does not stop the rest. */
export async function handler(at: Date) {
  const iso = at.toISOString();
  const due = await allIds('pacts', (q) => q.eq('status', 'active').lte('finalize_at', iso));
  const failedPacts = await inBatches(due, (id) => finalizePact(id, at));

  const { data: drafts, error: dErr } = await db.from('pacts')
    .update({ status: 'settled', settled_at: iso, stamp: false })
    .eq('status', 'draft').lte('finalize_at', iso).select('id');
  dbFail(dErr);

  const seasons = await allIds('seasons', (q) => q.eq('status', 'active'));
  const failedSeasons = await inBatches(seasons, (id) => recomputeSeason(id, at));

  return {
    finalized: due.length - failedPacts,
    draftsClosed: (drafts ?? []).length,
    seasonsChecked: seasons.length,
    failed: failedPacts + failedSeasons,
  };
}
