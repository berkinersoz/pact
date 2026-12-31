import { useQuery } from '@tanstack/react-query';
import { readPendingInvite } from '../invite';
import { readPairedSeen } from '../pairedSeen';
import { supabase } from '../supabase';
import type { CoupleRow, MemberRow, PastMemberRow } from '../types';
import { queryKeys } from './keys';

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
export function useCouple(options: { refetchInterval?: number | false } = {}) {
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

/** The name of the partner who left when this couple began, or null if they deleted their account. Off until it is needed. */
export function useLeftPartner(couple: CoupleRow | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...queryKeys.couple, couple?.id, 'left'],
    enabled: enabled && !!couple,
    queryFn: async (): Promise<string | null> => {
      const user = await sessionUser();
      const { data, error } = await supabase.from('past_members').select('*').order('left_at', { ascending: false });
      if (error) throw error;
      // Your new couple begins as they leave. Anyone else in the list is from an earlier one.
      const began = Date.parse(couple!.created_at);
      const row = ((data ?? []) as PastMemberRow[]).find((m) => m.user_id !== user?.id && Math.abs(Date.parse(m.left_at) - began) < 60_000);
      return row?.display_name ?? null;
    },
  });
}

/** An invite code saved from a link opened before sign-in. */
export function usePendingInvite() {
  return useQuery({ queryKey: queryKeys.pendingInvite, queryFn: readPendingInvite });
}

/** Whether this phone has shown that you two are paired. Storage that can't be read must not keep anyone out, so it counts as shown. */
export function usePairedSeen(coupleId: string | null) {
  return useQuery({
    queryKey: [...queryKeys.pairedSeen, coupleId],
    enabled: coupleId !== null,
    queryFn: () => readPairedSeen(coupleId!).catch(() => true),
  });
}
