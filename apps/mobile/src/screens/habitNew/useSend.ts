import { useState } from 'react';
import { ApiFailure } from '../../api';
import { errorMessage } from '../../errors';
import { favourChoice, madeBy, readTry, writeTry, type Draft, type FavourChoice, type Try } from '../../habitDraft';
import { useApiMutation, useFreshHabitOffers, useFreshHabits } from '../../queries';
import type { HabitWorld } from '../../useHabitWorld';

type Words = { what: string; cue: string; identity: string };
type NewHabit = Words & { target: number; favour?: FavourChoice; reminderTime?: string; countsTowardDream: boolean };

/** Makes the habit once, also when an answer got lost on the way and the person tries again. */
export function useSend(world: HabitWorld) {
  const { userId, partner, favours } = world;
  const create = useApiMutation<{ habitId: string }, NewHabit>('createHabit');
  const offer = useApiMutation<unknown, { habitId: string; seenOfferId: string | null; target: number; cue: string; favour?: FavourChoice }>('sendHabitOffer');
  const update = useApiMutation<unknown, { habitId: string; reminderTime?: string | null; countsTowardDream?: boolean } & Partial<Words>>('updateHabit');
  const [freshHabits, freshOffers] = [useFreshHabits(), useFreshHabitOffers()];
  const [problem, setProblem] = useState<string | null>(null);

  const remember = (lost: Try | null) => writeTry(userId, lost).catch(() => {});

  /** The habit is there already: only what changed since is sent, the number first, with the words your partner knows. */
  async function follow(habitId: string, lost: Try, d: Draft) {
    let { sent } = lost;
    await remember({ ...lost, habitId });
    if (d.target !== sent.target || (partner && d.favour !== sent.favour)) {
      const open = (await freshOffers()).find((o) => o.habit_id === habitId && o.status === 'open');
      if (open && open.from_user !== userId) throw new ApiFailure('changed', '');
      await offer.mutateAsync({ habitId, seenOfferId: open?.id ?? null, target: d.target, cue: sent.cue, ...(partner && { favour: favourChoice(d.favour, favours) }) });
      sent = { ...sent, target: d.target, favour: d.favour };
      await remember({ ...lost, habitId, sent });
    }
    const words = (['what', 'cue', 'identity'] as const).filter((part) => d[part] !== sent[part]);
    if (words.length > 0 || d.reminder !== sent.reminder || d.counts !== sent.counts) {
      await update.mutateAsync({
        habitId, ...Object.fromEntries(words.map((part) => [part, d[part]])),
        ...(d.reminder !== sent.reminder && { reminderTime: d.reminder }), ...(d.counts !== sent.counts && { countsTowardDream: d.counts }),
      });
    }
  }

  async function make(d: Draft): Promise<string> {
    await remember({ before: world.habits.map((h) => h.id), sent: d });
    try {
      const { habitId } = await create.mutateAsync({
        what: d.what, cue: d.cue, identity: d.identity, target: d.target, countsTowardDream: d.counts,
        ...(partner && { favour: favourChoice(d.favour, favours) }), ...(d.reminder && { reminderTime: d.reminder }),
      });
      return habitId;
    } catch (e) {
      // A clear no made nothing. Without an answer it may be there.
      if (e instanceof ApiFailure && e.code !== 'network' && e.code !== 'internal') await remember(null);
      throw e;
    }
  }

  async function send(draft: Draft, counts: boolean): Promise<string | null> {
    setProblem(null);
    const d = { ...draft, what: draft.what.trim(), cue: draft.cue.trim(), identity: draft.identity.trim(), favour: draft.favour.trim(), counts };
    try {
      const lost = await readTry(userId);
      const made = lost && madeBy(lost, await freshHabits(), userId);
      if (made) await follow(made.id, lost, d);
      const habitId = made ? made.id : await make(d);
      await remember(null);
      return habitId;
    } catch (e) {
      setProblem(errorMessage(e instanceof ApiFailure ? e : new ApiFailure('network', '')));
      return null;
    }
  }
  return { send, problem };
}
