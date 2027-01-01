import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { api, ApiFailure } from './api';
import { confirm } from './confirm';
import { copy } from './copy';
import { errorMessage } from './errors';
import { invalidates, queryKeys, useCouple, useMe, type WeekRows } from './queries';
import type { CheckinRow } from './types';

/** One habit on one day: what was last asked for, and what the server has. */
type Job = { want: boolean; row: CheckinRow | null };
type Failed = { couple: string; habitId: string; date: string; message: string; want: boolean; final: boolean };

const jobs = new Map<string, Job>();
let failed: Failed | null = null;
const watchers = new Set<() => void>();
const setFailed = (next: Failed | null) => { failed = next; for (const tell of watchers) tell(); };
const watch = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };

/** These stay the same however often you try. */
const settled: ReadonlySet<string> = new Set(['week_finalized', 'date_out_of_range', 'not_sealed', 'not_found', 'not_your_habit', 'not_in_couple']);
const refresh = (client: QueryClient) => Promise.all([...invalidates.checkIn].map((queryKey) => client.invalidateQueries({ queryKey })));

/**
 * Marks a habit done on a day, or takes that back. The week on the phone changes at once. The calls for one habit
 * and day go one after the other, the last tap decides, and a failed one takes back only itself.
 */
export function useCheckIn() {
  const client = useQueryClient();
  const couple = useCouple().data?.couple.id ?? '';
  const userId = useMe().data?.userId ?? '';
  const seen = useSyncExternalStore(watch, () => failed);

  const key = [...queryKeys.weeks, couple];
  const isIt = (habitId: string, date: string) => (c: CheckinRow) => c.habit_id === habitId && c.local_date === date;
  const show = (habitId: string, date: string, row: CheckinRow | null) => client.setQueryData<WeekRows>(key, (old) => old && {
    ...old, checkins: [...old.checkins.filter((c) => !isIt(habitId, date)(c)), ...(row ? [row] : [])],
  });
  const saving = (habitId: string, date: string): CheckinRow =>
    ({ id: `saving:${habitId}:${date}`, habit_id: habitId, user_id: userId, local_date: date, photo_path: null, created_at: new Date().toISOString() });

  const ask = async (habitId: string, date: string, want: boolean) => {
    if (failed?.habitId === habitId && failed.date === date) setFailed(null);
    // An older answer on its way would put the old week back.
    void client.cancelQueries({ queryKey: key });
    const name = `${couple} ${habitId} ${date}`;
    const running = jobs.get(name);
    const now = client.getQueryData<WeekRows>(key)?.checkins.find(isIt(habitId, date)) ?? null;
    const job: Job = running ?? { want, row: now };
    job.want = want;
    show(habitId, date, want ? job.row ?? saving(habitId, date) : null);
    if (running) return;
    jobs.set(name, job);
    try {
      while (job.want !== (job.row !== null)) {
        if (job.row) {
          await api('undoCheckIn', { checkinId: job.row.id }).catch((e: unknown) => {
            if (!(e instanceof ApiFailure && e.code === 'not_found')) throw e;
          });
          job.row = null;
        } else {
          const { checkinId } = await api<{ checkinId: string }>('checkIn', { habitId, localDate: date });
          job.row = { ...saving(habitId, date), id: checkinId };
          if (job.want) show(habitId, date, job.row);
        }
      }
    } catch (e) {
      show(habitId, date, job.row);
      const final = e instanceof ApiFailure && settled.has(e.code);
      if (final) for (const queryKey of [queryKeys.me, queryKeys.couple]) void client.invalidateQueries({ queryKey });
      setFailed({ couple, habitId, date, want: job.want, final, message: final ? errorMessage(e) : copy.today.notSaved });
    } finally {
      jobs.delete(name);
      // A week read while another save is on its way would hide that one.
      if (jobs.size === 0) void refresh(client);
    }
  };

  const mine = seen?.couple === couple ? seen : null;
  return {
    done: (h: { id: string }, date: string) => { void ask(h.id, date, true); },
    /** Asks first when a photo would go with it. */
    undo: (h: { id: string; name?: string; photoPath?: string }, date: string) => {
      const go = () => void ask(h.id, date, false);
      if (h.photoPath) confirm({ title: copy.habit.undoPhoto(h.name ?? ''), line: copy.habit.undoPhotoLine, action: copy.habit.undo, onConfirm: go });
      else go();
    },
    /** Adds an uploaded photo to the day, which also marks it done. Resolves to a sentence when it didn't work. */
    photo: async (h: { id: string }, date: string, photoPath: string): Promise<string | null> => {
      try {
        await api('checkIn', { habitId: h.id, localDate: date, photoPath });
        await refresh(client);
        return null;
      } catch (e) {
        return errorMessage(e);
      }
    },
    /** The last one that couldn't be saved. `retry` is null when trying again can't help. */
    failed: mine && { habitId: mine.habitId, date: mine.date, message: mine.message, retry: mine.final ? null : () => { void ask(mine.habitId, mine.date, mine.want); } },
    dismiss: () => setFailed(null),
  };
}
