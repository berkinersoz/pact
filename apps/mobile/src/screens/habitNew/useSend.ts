import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ApiFailure } from '../../api';
import { errorMessage } from '../../errors';
import { favourChoice, type Draft, type FavourChoice } from '../../habitDraft';
import { queryKeys, useApiMutation, useFreshHabits } from '../../queries';
import type { HabitWorld } from '../../useHabitWorld';

type NewHabit = { what: string; cue: string; identity: string; target: number; favour?: FavourChoice; reminderTime?: string; countsTowardDream: boolean };

/** Makes the habit once, also when an answer got lost on the way and the person tries again. */
export function useSend(world: HabitWorld) {
  const client = useQueryClient();
  const create = useApiMutation<{ habitId: string }, NewHabit>('createHabit');
  const fresh = useFreshHabits();
  const [problem, setProblem] = useState<string | null>(null);
  /** The habits there were before a try whose answer never came. */
  const before = useRef<Set<string> | null>(null);

  async function send(d: Draft, counts: boolean): Promise<string | null> {
    setProblem(null);
    const words = { what: d.what.trim(), cue: d.cue.trim(), identity: d.identity.trim() };
    try {
      if (before.current) {
        const made = (await fresh()).find((h) => h.user_id === world.userId && !before.current!.has(h.id)
          && h.what === words.what && h.cue === words.cue && h.identity === words.identity);
        if (made) return made.id;
      }
      before.current = new Set(world.habits.map((h) => h.id));
      const { habitId } = await create.mutateAsync({
        ...words, target: d.target, countsTowardDream: counts,
        ...(world.partner && { favour: favourChoice(d.favour, world.favours) }), ...(d.reminder && { reminderTime: d.reminder }),
      });
      return habitId;
    } catch (e) {
      const code = e instanceof ApiFailure ? e.code : 'network';
      if (code !== 'network' && code !== 'internal') before.current = null;
      // A partner who came or left makes a favour needed, or too much.
      if (code === 'invalid_input') for (const queryKey of [queryKeys.me, queryKeys.couple]) void client.invalidateQueries({ queryKey });
      if (code === 'favour_not_active') void client.invalidateQueries({ queryKey: queryKeys.favours });
      setProblem(errorMessage(e instanceof ApiFailure ? e : new ApiFailure('network', '')));
      return null;
    }
  }
  return { send, problem };
}
