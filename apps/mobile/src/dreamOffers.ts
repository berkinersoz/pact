import { payloadOf, samePicture, type PicturePayload } from './picture';
import type { PictureColumns } from './types';

/** One version of a Dream, as the API takes it. */
export type Version = { name: string; steps: number; picture: PicturePayload };
export type Part = keyof Version;
export type Side = 'yours' | 'theirs';

export const versionOf = (row: PictureColumns & { name: string; steps: number }): Version => ({ name: row.name, steps: row.steps, picture: payloadOf(row) });

/** What the two versions don't agree on, in the order it is shown. */
export function differences(mine: Version, theirs: Version): Part[] {
  return [
    ...(mine.name !== theirs.name ? ['name' as const] : []),
    ...(!samePicture(mine.picture, theirs.picture) ? ['picture' as const] : []),
    ...(mine.steps !== theirs.steps ? ['steps' as const] : []),
  ];
}

/** The version to answer with. Theirs, except for what was picked from yours. */
export function mixOffers(mine: Version, theirs: Version, picks: Partial<Record<Part, Side>>): Version {
  const from = (part: Part) => (picks[part] === 'yours' ? mine : theirs);
  return { name: from('name').name, steps: from('steps').steps, picture: from('picture').picture };
}
