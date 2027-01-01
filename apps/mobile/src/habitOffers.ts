import type { HabitOfferRow } from './types';

/** What two people agree on for a habit. */
export type Terms = { target: number; cue: string; favourId: string };
export type Part = keyof Terms;
export type Side = 'yours' | 'theirs';

export const termsOf = (row: Pick<HabitOfferRow, 'target' | 'cue' | 'favour_id'>): Terms => ({ target: row.target, cue: row.cue, favourId: row.favour_id ?? '' });

/** What the two versions don't agree on, in the order it is shown. */
export const differences = (mine: Terms, theirs: Terms): Part[] => (['target', 'cue', 'favourId'] as const).filter((part) => mine[part] !== theirs[part]);

/** The version to answer with. Theirs, except for what was picked from yours. */
export function mixTerms(mine: Terms, theirs: Terms, picks: Partial<Record<Part, Side>>): Terms {
  const from = (part: Part) => (picks[part] === 'yours' ? mine : theirs);
  return { target: from('target').target, cue: from('cue').cue, favourId: from('favourId').favourId };
}
