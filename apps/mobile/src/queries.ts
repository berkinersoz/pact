import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { api, type ActionName, type ApiFailure } from './api';
import { readPendingInvite } from './invite';
import { supabase } from './supabase';
import type { CoupleRow, FavourRow, MemberRow } from './types';

// Reads go straight to the tables (RLS limits them to the caller's couple);
// writes go through api() and then invalidate the keys they affect.

export const queryKeys = {
  me: ['me'],
  couple: ['couple'],
  favours: ['favours'],
  invite: ['invite'],
  pendingInvite: ['pendingInvite'],
} as const satisfies Record<string, QueryKey>;

/** What each action changes. A key invalidates every query whose key starts with it. */
export const invalidates: Record<ActionName, readonly QueryKey[]> = {
  createCouple: [queryKeys.me, queryKeys.couple],
  acceptInvite: [queryKeys.me, queryKeys.couple, queryKeys.favours, queryKeys.invite],
  createInvite: [queryKeys.invite],
  setSettleSchedule: [queryKeys.couple],
  approveFavour: [queryKeys.favours],
  proposeFavour: [queryKeys.favours],
  removeFavour: [queryKeys.favours],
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

/** The caller's couple and both members, or null when not in a couple. Archived couples stay readable, so leave them out. */
export function useCouple(options: { refetchInterval?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.couple,
    refetchInterval: options.refetchInterval,
    queryFn: async (): Promise<CoupleData | null> => {
      const user = await sessionUser();
      if (!user) return null;
      const [couple, members] = await Promise.all([
        supabase.from('couples').select('*').is('ended_at', null).maybeSingle(),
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

/** Every favour of the current couple, approved or not, so the menu can show who said yes. */
export function useFavours() {
  const coupleId = useCouple().data?.couple.id;
  return useQuery({
    queryKey: [...queryKeys.favours, coupleId],
    enabled: !!coupleId,
    queryFn: async (): Promise<FavourRow[]> => {
      const { data, error } = await supabase.from('favours').select('*').eq('couple_id', coupleId!).order('title');
      if (error) throw error;
      return (data ?? []) as FavourRow[];
    },
  });
}

/** An invite code saved from a link opened before sign-in. */
export function usePendingInvite() {
  return useQuery({ queryKey: queryKeys.pendingInvite, queryFn: readPendingInvite });
}
