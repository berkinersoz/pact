import { addWeeks, localDate, weekEnd } from '@pact/core';
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { api, type ActionName, type ApiFailure } from './api';
import { readPendingInvite } from './invite';
import { supabase } from './supabase';
import type {
  ActiveForfeitRow, CheckinRow, CommitmentRow, CoupleRow, ForfeitItemRow, HabitRow, MemberRow, PactRow, ReactionRow, RescueRow, SeasonRow, WeekResultRow,
} from './types';

// Reads go straight to the tables (RLS limits them to the caller's couple);
// writes go through api() and then invalidate the keys they affect.

export const queryKeys = {
  me: ['me'],
  couple: ['couple'],
  season: ['season'],
  /** Prefix for everything pact-scoped (current pact, habits, check-ins, rescues). */
  pact: ['pact'],
  currentPact: ['pact', 'current'],
  /** Prefix for the forfeit menu and the active (approved) forfeits. */
  forfeits: ['forfeits'],
  activeForfeits: ['forfeits', 'active'],
  forfeitItems: ['forfeits', 'items'],
  invite: ['invite'],
  /** Prefix for settled weeks: week results, forfeits owed, rescue debts. */
  results: ['results'],
  pendingInvite: ['pendingInvite'],
} as const satisfies Record<string, QueryKey>;

/** What each action changes. A key invalidates every query whose key starts with it. */
export const invalidates: Record<ActionName, readonly QueryKey[]> = {
  createCouple: [queryKeys.me, queryKeys.couple],
  acceptInvite: [queryKeys.me, queryKeys.couple, queryKeys.forfeits, queryKeys.season, queryKeys.pact, queryKeys.invite],
  createInvite: [queryKeys.invite],
  setSettleSchedule: [queryKeys.couple, queryKeys.pact],
  approveForfeit: [queryKeys.forfeits],
  proposeForfeit: [queryKeys.forfeits],
  vetoForfeit: [queryKeys.forfeits, queryKeys.pact],
  startSeason: [queryKeys.season, queryKeys.pact],
  saveDraft: [queryKeys.pact],
  signPact: [queryKeys.pact],
  checkIn: [queryKeys.pact],
  undoCheckIn: [queryKeys.pact],
  react: [queryKeys.pact],
  rescue: [queryKeys.pact, queryKeys.results],
  confirmSettle: [queryKeys.pact, queryKeys.season, queryKeys.results],
  serveForfeit: [queryKeys.results, queryKeys.pact, queryKeys.season],
  deleteAccount: [],
};

/** Calls `api(action, params)`, then invalidates the action's keys. */
export function useApiMutation<TResult = unknown, TParams extends object = Record<string, unknown>>(action: ActionName) {
  const client = useQueryClient();
  return useMutation<TResult, ApiFailure, TParams>({
    mutationFn: (params) => api<TResult>(action, params),
    onSuccess: () => Promise.all(invalidates[action].map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
}

async function sessionUser() {
  const { data } = await supabase.auth.getSession();
  return data.session?.user ?? null;
}

export type Me = { userId: string; email: string | null; member: MemberRow | null };

/** The signed-in user and their membership row (null member = not in a couple yet). */
export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async (): Promise<Me | null> => {
      const user = await sessionUser();
      if (!user) return null;
      const { data, error } = await supabase.from('members').select('*').eq('user_id', user.id).maybeSingle();
      if (error) throw error;
      return { userId: user.id, email: user.email ?? null, member: (data as MemberRow | null) ?? null };
    },
  });
}

export type CoupleData = { couple: CoupleRow; members: MemberRow[]; partner: MemberRow | null };

/** The caller's couple and both members, or null when not in a couple. */
export function useCouple(options: { refetchInterval?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.couple,
    refetchInterval: options.refetchInterval,
    queryFn: async (): Promise<CoupleData | null> => {
      const user = await sessionUser();
      if (!user) return null;
      const [couple, members] = await Promise.all([
        supabase.from('couples').select('*').maybeSingle(),
        supabase.from('members').select('*').order('created_at'),
      ]);
      if (couple.error) throw couple.error;
      if (members.error) throw members.error;
      if (!couple.data) return null;
      const rows = (members.data ?? []) as MemberRow[];
      return {
        couple: couple.data as CoupleRow,
        members: rows,
        partner: rows.find((m) => m.user_id !== user.id) ?? null,
      };
    },
  });
}

/** `week_start` of every pact the couple has: Dream setup must not overlap them. */
export function usePactWeekStarts() {
  return useQuery({
    queryKey: [...queryKeys.pact, 'weekStarts'],
    queryFn: async (): Promise<string[]> => {
      if (!(await sessionUser())) return [];
      const { data, error } = await supabase.from('pacts').select('week_start');
      if (error) throw error;
      return (data ?? []).map((r) => (r as { week_start: string }).week_start);
    },
  });
}

/** The couple's latest Dream season (active, earned or missed), or null if they never had one. */
export function useSeason() {
  return useQuery({
    queryKey: queryKeys.season,
    queryFn: async (): Promise<SeasonRow | null> => {
      if (!(await sessionUser())) return null;
      const { data, error } = await supabase.from('seasons').select('*')
        .order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (error) throw error;
      return (data as SeasonRow | null) ?? null;
    },
  });
}

/** Settled pacts of a season that earned a stamp. */
export function useSeasonStamps(seasonId: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.pact, 'stamps', seasonId],
    enabled: !!seasonId,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.from('pacts').select('id')
        .eq('season_id', seasonId!).eq('status', 'settled').eq('stamp', true);
      if (error) throw error;
      return (data ?? []).length;
    },
  });
}

/** One pact by id; `refetchInterval` polls while waiting for the partner. */
export function usePact(pactId: string | undefined, options: { refetchInterval?: (pact: PactRow | null | undefined) => number | false } = {}) {
  return useQuery({
    queryKey: [...queryKeys.pact, 'one', pactId],
    enabled: !!pactId,
    refetchInterval: (q) => options.refetchInterval?.(q.state.data) ?? false,
    queryFn: async (): Promise<PactRow | null> => {
      const { data, error } = await supabase.from('pacts').select('*').eq('id', pactId!).maybeSingle();
      if (error) throw error;
      return (data as PactRow | null) ?? null;
    },
  });
}

/** Stored per-partner results of one pact. */
export function useWeekResults(pactId: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.results, 'pact', pactId],
    enabled: !!pactId,
    queryFn: async (): Promise<WeekResultRow[]> => {
      const { data, error } = await supabase.from('week_results').select('*').eq('pact_id', pactId!);
      if (error) throw error;
      return (data ?? []) as WeekResultRow[];
    },
  });
}

export type HistoryWeek = { pact: PactRow; results: WeekResultRow[] };

/** Settled pacts with their results, newest first. */
export function useHistory() {
  return useQuery({
    queryKey: [...queryKeys.results, 'history'],
    queryFn: async (): Promise<HistoryWeek[]> => {
      if (!(await sessionUser())) return [];
      const pacts = await supabase.from('pacts').select('*').eq('status', 'settled').order('week_start', { ascending: false });
      if (pacts.error) throw pacts.error;
      const rows = ((pacts.data ?? []) as PactRow[]).sort((a, b) => b.week_start.localeCompare(a.week_start));
      if (rows.length === 0) return [];
      const results = await supabase.from('week_results').select('*').in('pact_id', rows.map((p) => p.id));
      if (results.error) throw results.error;
      const all = (results.data ?? []) as WeekResultRow[];
      // Settled pacts without results are drafts closed unsigned: nothing to show.
      return rows.map((pact) => ({ pact, results: all.filter((r) => r.pact_id === pact.id) }))
        .filter((w) => w.results.length > 0);
    },
  });
}

/** Forfeits both partners approved and nobody vetoed: the only ones a pact may use. */
export function useActiveForfeits() {
  return useQuery({
    queryKey: queryKeys.activeForfeits,
    queryFn: async (): Promise<ActiveForfeitRow[]> => {
      if (!(await sessionUser())) return [];
      const { data, error } = await supabase.from('active_forfeits').select('*').order('title');
      if (error) throw error;
      return (data ?? []) as ActiveForfeitRow[];
    },
  });
}

/** Every forfeit of the couple (approved or not), so the menu can show approval state. */
export function useForfeitItems() {
  return useQuery({
    queryKey: queryKeys.forfeitItems,
    queryFn: async (): Promise<ForfeitItemRow[]> => {
      if (!(await sessionUser())) return [];
      const { data, error } = await supabase.from('forfeit_items').select('*').order('title');
      if (error) throw error;
      return (data ?? []) as ForfeitItemRow[];
    },
  });
}

export type SetupPact = {
  /** All the couple's pacts, so a draft that turned active can be recognised. */
  pacts: PactRow[];
  /** The couple's draft pact, if one exists. */
  draft: PactRow | null;
  /** Both partners' commitments and habits for the draft. */
  commitments: CommitmentRow[];
  habits: HabitRow[];
};

/** The draft pact being set up, with both partners' saved sides; `refetchInterval` polls for the partner. */
export function useSetupPact(options: { refetchInterval?: number | false } = {}) {
  const couple = useCouple();
  const timezone = couple.data?.couple.timezone;
  const today = timezone ? localDate(new Date(), timezone) : null;
  return useQuery({
    queryKey: [...queryKeys.pact, 'setup', timezone, today],
    enabled: !!timezone,
    refetchInterval: options.refetchInterval,
    queryFn: async (): Promise<SetupPact> => {
      const empty: SetupPact = { pacts: [], draft: null, commitments: [], habits: [] };
      if (!(await sessionUser())) return empty;
      const pacts = await supabase.from('pacts').select('*').order('week_start');
      if (pacts.error) throw pacts.error;
      const rows = (pacts.data ?? []) as PactRow[];
      // A draft whose week has ended can never be signed (finalizeDue closes it): ignore it.
      const draft = rows.find((p) => p.status === 'draft' && weekEnd(p.week_start) >= today!) ?? null;
      if (!draft) return { ...empty, pacts: rows };
      const [commitments, habits] = await Promise.all([
        supabase.from('commitments').select('*').eq('pact_id', draft.id),
        supabase.from('habits').select('*').eq('pact_id', draft.id).order('position'),
      ]);
      if (commitments.error) throw commitments.error;
      if (habits.error) throw habits.error;
      return {
        pacts: rows,
        draft,
        commitments: (commitments.data ?? []) as CommitmentRow[],
        habits: (habits.data ?? []) as HabitRow[],
      };
    },
  });
}

/** The pact whose 7 dates contain `today`, else the earliest draft after today, else null. */
export function pickCurrentPact(pacts: readonly PactRow[], today: string): PactRow | null {
  const containing = pacts.find((p) => p.week_start <= today && today <= weekEnd(p.week_start));
  if (containing) return containing;
  const next = pacts
    .filter((p) => p.status === 'draft' && p.week_start > today)
    .sort((a, b) => a.week_start.localeCompare(b.week_start));
  return next[0] ?? null;
}

/** What the week tab shows, from the couple's recent and upcoming pacts. */
export type WeekView = {
  /** The pact whose dates contain today, else the earliest upcoming draft. */
  current: PactRow | null;
  /** An active pact from an earlier week whose settle window is still open (it can cross midnight). */
  settling: PactRow | null;
  /** The next week's draft, once the current week is settled or settling. */
  nextDraft: PactRow | null;
  /** True when next week has no pact yet and the current week is settled or settling. */
  needsNextSetup: boolean;
};

/** Settle window: settle_opens_at <= now < finalize_at, on an active pact. */
export function isSettleOpen(p: PactRow, nowMs: number): boolean {
  return p.status === 'active' && nowMs >= Date.parse(p.settle_opens_at) && nowMs < Date.parse(p.finalize_at);
}

export function pickWeekView(pacts: readonly PactRow[], today: string, nowMs: number): WeekView {
  const current = pickCurrentPact(pacts, today);
  const settling = pacts.find((p) => p.id !== current?.id && isSettleOpen(p, nowMs)) ?? null;
  const done = !!current && (current.status === 'settled' || isSettleOpen(current, nowMs));
  const later = done ? pacts.filter((p) => p.week_start > current!.week_start) : [];
  const nextDraft = later.filter((p) => p.status === 'draft').sort((a, b) => a.week_start.localeCompare(b.week_start))[0] ?? null;
  return { current, settling, nextDraft, needsNextSetup: done && later.length === 0 };
}

/** The couple's pacts from the last two weeks onwards, judged by today's date in their time zone. */
export function useCurrentPacts() {
  const couple = useCouple();
  const timezone = couple.data?.couple.timezone;
  // Today is part of the key: after midnight the cached answer no longer applies.
  const today = timezone ? localDate(new Date(), timezone) : null;
  return useQuery({
    queryKey: [...queryKeys.currentPact, timezone, today],
    enabled: !!timezone,
    refetchOnWindowFocus: 'always',
    queryFn: async (): Promise<PactRow[]> => {
      // Two weeks back: last week's pact can still be settling after its last date has passed.
      const { data, error } = await supabase.from('pacts').select('*')
        .gt('week_start', addWeeks(today!, -2)).order('week_start');
      if (error) throw error;
      return (data ?? []) as PactRow[];
    },
  });
}

export type WeekData = {
  habits: HabitRow[];
  checkins: CheckinRow[];
  reactions: ReactionRow[];
  rescues: RescueRow[];
};

/** Habits, check-ins, reactions and rescues of one pact, both partners'. */
export function useWeekData(pactId: string | undefined) {
  return useQuery({
    queryKey: [...queryKeys.pact, 'week', pactId],
    enabled: !!pactId,
    refetchOnWindowFocus: 'always',
    queryFn: async (): Promise<WeekData> => {
      const habits = await supabase.from('habits').select('*').eq('pact_id', pactId!).order('position');
      if (habits.error) throw habits.error;
      const rows = (habits.data ?? []) as HabitRow[];
      const habitIds = rows.map((h) => h.id);
      const [checkins, rescues] = await Promise.all([
        supabase.from('checkins').select('*').in('habit_id', habitIds).order('local_date'),
        supabase.from('rescues').select('*').eq('pact_id', pactId!),
      ]);
      if (checkins.error) throw checkins.error;
      if (rescues.error) throw rescues.error;
      const done = (checkins.data ?? []) as CheckinRow[];
      const reactions = await supabase.from('reactions').select('*').in('checkin_id', done.map((c) => c.id));
      if (reactions.error) throw reactions.error;
      return {
        habits: rows,
        checkins: done,
        reactions: (reactions.data ?? []) as ReactionRow[],
        rescues: (rescues.data ?? []) as RescueRow[],
      };
    },
  });
}

/** An invite code saved from a link opened before sign-in. */
export function usePendingInvite() {
  return useQuery({ queryKey: queryKeys.pendingInvite, queryFn: readPendingInvite });
}
