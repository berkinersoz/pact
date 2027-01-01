import AsyncStorage from '@react-native-async-storage/async-storage';
import { FAVOUR_PRESETS, MONEY_WORDS } from '@pact/core';
import type { FavourRow, HabitRow } from './types';

/** A favour as the API takes it. */
export type FavourChoice = { id: string } | { title: string };

export type Blank = 'what' | 'cue' | 'identity' | 'favour';
/** A habit that isn't sent yet. `reminder` is 'HH:MM', or null for none. */
export type Draft = Record<Blank, string> & { target: number; reminder: string | null; counts: boolean };

/** Alone there is nobody to do a favour for. */
export const blanksOf = (alone: boolean): Blank[] => (alone ? ['what', 'cue', 'identity'] : ['what', 'cue', 'identity', 'favour']);

/** The first blank that still needs you. */
export const firstEmpty = (d: Draft, alone: boolean): Blank | null =>
  blanksOf(alone).find((b) => !d[b].trim() || (b === 'favour' && MONEY_WORDS.test(d.favour))) ?? null;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const onMenu = (title: string, menu: FavourRow[]) => menu.find((f) => !f.removed_by && same(f.title, title));

/** A title that is on the menu gives its id. */
export function favourChoice(title: string, menu: FavourRow[]): FavourChoice {
  const row = onMenu(title, menu);
  return row ? { id: row.id } : { title: title.trim() };
}

/** Whether both of you said yes to it before. */
export const isAgreed = (title: string, menu: FavourRow[]): boolean => (onMenu(title, menu)?.approved_by.length ?? 0) >= 2;

/** Whether your partner's yes is still missing. */
export const needsYes = (title: string, menu: FavourRow[], partnerId: string): boolean => !onMenu(title, menu)?.approved_by.includes(partnerId);

const IDEAS = 8;
/** What you both said yes to, then Pact's own ideas, without what one of you took off the menu. */
export function favourIdeas(menu: FavourRow[]): string[] {
  const agreed = menu.filter((f) => !f.removed_by && f.approved_by.length >= 2).map((f) => f.title);
  const more = FAVOUR_PRESETS.filter((idea) => !agreed.some((a) => same(a, idea)) && !menu.some((f) => f.removed_by && same(f.title, idea)));
  return [...agreed, ...more.slice(0, Math.max(0, IDEAS - agreed.length))];
}

/** A favour inside a sentence: "Sam gets breakfast in bed". What the two of you wrote stays as it is. */
export const inSentence = (title: string) =>
  FAVOUR_PRESETS.includes(title) ? title.charAt(0).toLowerCase() + title.slice(1) : title;

// One unfinished sentence for each person, kept on the phone.
const key = (userId: string) => `pact.habitDraft.${userId}`;

export async function readDraft(userId: string): Promise<Draft | null> {
  try {
    const d = JSON.parse((await AsyncStorage.getItem(key(userId))) ?? 'null') as Partial<Draft> | null;
    const words = (['what', 'cue', 'identity', 'favour'] as const).every((b) => typeof d?.[b] === 'string');
    return d && words && typeof d.target === 'number' && typeof d.counts === 'boolean' && (d.reminder === null || typeof d.reminder === 'string') ? (d as Draft) : null;
  } catch {
    return null;
  }
}

export const writeDraft = (userId: string, d: Draft | null): Promise<void> =>
  d ? AsyncStorage.setItem(key(userId), JSON.stringify(d)) : AsyncStorage.removeItem(key(userId));

/** A habit that was sent and got no answer yet: what there was before, what was sent, and its id once it is found. */
export type Try = { before: string[]; sent: Draft; habitId?: string };
const tryKey = (userId: string) => `pact.habitTry.${userId}`;

export async function readTry(userId: string): Promise<Try | null> {
  try {
    const lost = JSON.parse((await AsyncStorage.getItem(tryKey(userId))) ?? 'null') as Try | null;
    return lost && Array.isArray(lost.before) && typeof lost.sent?.what === 'string' ? lost : null;
  } catch {
    return null;
  }
}

export const writeTry = (userId: string, lost: Try | null): Promise<void> =>
  lost ? AsyncStorage.setItem(tryKey(userId), JSON.stringify(lost)) : AsyncStorage.removeItem(tryKey(userId));

/** The habit an unanswered try made after all. Your partner may have changed its time, never its other words. */
export const madeBy = ({ before, sent, habitId }: Try, habits: HabitRow[], userId: string): HabitRow | null =>
  habits.find((h) => (habitId ? h.id === habitId : h.user_id === userId && !before.includes(h.id) && h.what === sent.what && h.identity === sent.identity)) ?? null;
