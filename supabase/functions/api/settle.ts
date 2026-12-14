import {
  computeWeekResults,
  localDate,
  SEASON_WEEKS,
  seasonStatus,
  seasonWeekIndex,
} from '../../../packages/core/src/index.ts';
import type { SettlementInput, SettlementResult } from '../../../packages/core/src/index.ts';
import { db } from './db.ts';
import { dbFail } from './errors.ts';

/** What a settlement is computed from, plus the ids `finalize_pact` re-checks under lock. */
type Snapshot = {
  input: SettlementInput;
  seasonId: string;
  checkinIds: string[];
  rescueIds: string[];
  openDebtIds: string[];
};

async function loadSnapshot(pactId: string): Promise<Snapshot> {
  const [pact, commits, habits, rescues] = await Promise.all([
    db.from('pacts').select('season_id').eq('id', pactId).single(),
    db.from('commitments').select('user_id, forfeit_item_id').eq('pact_id', pactId),
    db.from('habits').select('id, user_id, target_per_week').eq('pact_id', pactId),
    db.from('rescues').select('id, rescuer_id, rescued_id').eq('pact_id', pactId).order('created_at').order('id'),
  ]);
  dbFail(pact.error);
  dbFail(commits.error);
  dbFail(habits.error);
  dbFail(rescues.error);
  const members = (commits.data ?? []).map((c) => c.user_id as string).sort();
  if (members.length !== 2) throw new Error(`pact ${pactId} has ${members.length} commitments`);

  const habitIds = (habits.data ?? []).map((h) => h.id as string);
  const [checkins, debts] = await Promise.all([
    db.from('checkins').select('id, habit_id').in('habit_id', habitIds),
    db.from('rescue_debts').select('id, owed_by, owed_to').is('repaid_by_rescue_id', null)
      .in('owed_by', members).in('owed_to', members).order('created_at').order('id'),
  ]);
  dbFail(checkins.error);
  dbFail(debts.error);

  const counts = new Map<string, number>();
  for (const c of checkins.data ?? []) counts.set(c.habit_id, (counts.get(c.habit_id) ?? 0) + 1);
  const input: SettlementInput = {
    members: members as [string, string],
    habits: Object.fromEntries(members.map((u) => [u, (habits.data ?? [])
      .filter((h) => h.user_id === u)
      .map((h) => ({ target: h.target_per_week as number, count: counts.get(h.id) ?? 0 }))])),
    forfeitItemId: Object.fromEntries((commits.data ?? [])
      .filter((c) => c.forfeit_item_id).map((c) => [c.user_id, c.forfeit_item_id])),
    rescues: (rescues.data ?? []).map((r) => ({ id: r.id, rescuerId: r.rescuer_id, rescuedId: r.rescued_id })),
    openDebts: (debts.data ?? []).map((d) => ({ id: d.id, owedBy: d.owed_by, owedTo: d.owed_to })),
  };
  return {
    input,
    seasonId: pact.data!.season_id as string,
    checkinIds: (checkins.data ?? []).map((c) => c.id as string),
    rescueIds: (rescues.data ?? []).map((r) => r.id as string),
    openDebtIds: (debts.data ?? []).map((d) => d.id as string),
  };
}

/** The settlement an active pact would get right now. */
export async function previewPact(pactId: string): Promise<SettlementResult> {
  return computeWeekResults((await loadSnapshot(pactId)).input);
}

/** A settled pact's stored results, in the same shape as a preview. */
export async function storedResults(pactId: string): Promise<SettlementResult> {
  const [pact, rows, rescues] = await Promise.all([
    db.from('pacts').select('stamp').eq('id', pactId).single(),
    db.from('week_results').select('user_id, outcome, forfeit_item_id').eq('pact_id', pactId),
    db.from('rescues').select('id, outcome').eq('pact_id', pactId),
  ]);
  dbFail(pact.error);
  dbFail(rows.error);
  dbFail(rescues.error);
  const rescueIds = (rescues.data ?? []).map((r) => r.id as string);
  const [created, repaid] = await Promise.all([
    db.from('rescue_debts').select('owed_by, owed_to, rescue_id').in('rescue_id', rescueIds).order('created_at').order('id'),
    db.from('rescue_debts').select('id, repaid_by_rescue_id').in('repaid_by_rescue_id', rescueIds).order('id'),
  ]);
  dbFail(created.error);
  dbFail(repaid.error);
  return {
    results: Object.fromEntries((rows.data ?? []).map((r) => [r.user_id, { outcome: r.outcome, forfeitItemId: r.forfeit_item_id }])),
    rescueOutcomes: Object.fromEntries((rescues.data ?? []).filter((r) => r.outcome).map((r) => [r.id, r.outcome])),
    debtsCreated: (created.data ?? []).map((d) => ({ owedBy: d.owed_by, owedTo: d.owed_to, rescueId: d.rescue_id })),
    debtsRepaid: (repaid.data ?? []).map((d) => ({ debtId: d.id, rescueId: d.repaid_by_rescue_id })),
    stamp: pact.data!.stamp ?? false,
  };
}

const MAX_ATTEMPTS = 3;

/**
 * Finalises an active pact exactly once: computes the settlement with core from a
 * snapshot, then `finalize_pact` applies it in one transaction if the pact is still
 * active and the snapshot still matches (else recompute and retry). Recomputes the
 * season afterwards. Returns the settlement applied by this call, or null when the
 * pact was not active (already settled by another caller, or a draft).
 */
export async function finalizePact(pactId: string, now: Date = new Date()): Promise<SettlementResult | null> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const snap = await loadSnapshot(pactId);
    const r = computeWeekResults(snap.input);
    const payload = {
      stamp: r.stamp,
      results: Object.entries(r.results).map(([userId, x]) => ({
        user_id: userId, outcome: x.outcome, forfeit_item_id: x.forfeitItemId,
      })),
      rescues: Object.entries(r.rescueOutcomes).map(([id, outcome]) => ({ id, outcome })),
      debts_created: r.debtsCreated.map((d) => ({ owed_by: d.owedBy, owed_to: d.owedTo, rescue_id: d.rescueId })),
      debts_repaid: r.debtsRepaid.map((d) => ({ debt_id: d.debtId, rescue_id: d.rescueId })),
      checkin_ids: snap.checkinIds,
      rescue_ids: snap.rescueIds,
      open_debt_ids: snap.openDebtIds,
    };
    const { data: outcome, error } = await db.rpc('finalize_pact', { p_pact: pactId, p_payload: payload });
    dbFail(error);
    if (outcome === 'stale') continue;
    if (outcome === 'ok') {
      await recomputeSeason(snap.seasonId, now);
      return r;
    }
    return null;
  }
  throw new Error(`finalize_pact ${pactId}: data kept changing`);
}

/** Season weeks whose last date has passed in the couple's timezone (0..8). */
export function weeksElapsed(firstWeekStart: string, now: Date, tz: string): number {
  return Math.min(SEASON_WEEKS, Math.max(0, seasonWeekIndex(firstWeekStart, localDate(now, tz)) - 1));
}

/** Updates an active season to earned/missed when that is now decided. Returns its status. */
export async function recomputeSeason(seasonId: string, now: Date): Promise<string> {
  const [season, pacts] = await Promise.all([
    db.from('seasons').select('status, stamps_needed, first_week_start, couples(timezone)').eq('id', seasonId).single(),
    db.from('pacts').select('status, stamp, week_start').eq('season_id', seasonId),
  ]);
  dbFail(season.error);
  dbFail(pacts.error);
  const s = season.data!;
  if (s.status !== 'active') return s.status as string;
  const tz = (s.couples as unknown as { timezone: string }).timezone;
  const stamps = (pacts.data ?? []).filter((p) => p.stamp === true).length;
  const pending = (pacts.data ?? []).filter((p) => p.status === 'active').length;
  // A settled pact's week is over and decided, even before its last date has passed locally
  // (settle-up opens on the last day): count it, and every week before it, as elapsed.
  const settledWeeks = (pacts.data ?? []).filter((p) => p.status === 'settled')
    .map((p) => seasonWeekIndex(s.first_week_start as string, p.week_start as string));
  const elapsed = Math.min(SEASON_WEEKS, Math.max(weeksElapsed(s.first_week_start as string, now, tz), ...settledWeeks));
  let status = seasonStatus(stamps, s.stamps_needed as number, elapsed);
  // A week has ended before its pact is finalised (settle-up runs up to 18 hours
  // later): never call a season missed while an unsettled pact could still save it.
  if (status === 'missed' && seasonStatus(stamps + pending, s.stamps_needed as number, elapsed) !== 'missed') {
    status = 'active';
  }
  if (status === 'active') return status;
  const { error } = await db.from('seasons').update({ status }).eq('id', seasonId).eq('status', 'active');
  dbFail(error);
  return status;
}
