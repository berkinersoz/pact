import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { ApiFailure } from './api';
import { errorMessage } from './errors';
import type { FavourChoice } from './habitDraft';
import type { Ask } from './habitView';
import { queryKeys, useApiMutation } from './queries';

export type HabitVersion = { target: number; cue: string; favour: FavourChoice };

/** Answers one version of a habit, the one on screen: your seal on it, or a version of your own. Null when it didn't go through. */
export function useHabitAnswer({ offer }: Ask, onChanged: () => void) {
  const client = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);
  const yes = useApiMutation<unknown, { habitId: string; offerId: string }>('sealHabit');
  const back = useApiMutation<{ status: 'sealed' | 'sent' }, HabitVersion & { habitId: string; seenOfferId: string; note?: string }>('sendHabitOffer');
  const say = async <T,>(call: () => Promise<T>): Promise<T | null> => {
    setProblem(null);
    try {
      return await call();
    } catch (e) {
      const code = (e as ApiFailure).code;
      if (code === 'favour_not_active') void client.invalidateQueries({ queryKey: queryKeys.favours });
      if (code === 'changed') onChanged();
      else setProblem(errorMessage(e));
      return null;
    }
  };
  return {
    problem, busy: yes.isPending || back.isPending,
    seal: () => say(async () => { await yes.mutateAsync({ habitId: offer.habit_id, offerId: offer.id }); return 'sealed' as const; }),
    send: (v: HabitVersion, note?: string) =>
      say(async () => (await back.mutateAsync({ habitId: offer.habit_id, seenOfferId: offer.id, ...v, ...(note ? { note } : {}) })).status),
  };
}
