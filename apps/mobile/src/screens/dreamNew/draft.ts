import { STEPS_DEFAULT } from '@pact/core';
import { copy } from '../../copy';
import type { ChosenPicture } from '../../picture';

export type Draft = { name: string; picture: ChosenPicture | null; steps: number };
export const blank: Draft = { name: '', picture: null, steps: STEPS_DEFAULT };

/** The ready-made Dreams: a drawing, a name and a length that suits it. */
export const postcards = [
  { postcard: 'lisbon', title: 'A weekend in Lisbon', steps: 8 },
  { postcard: 'concert', title: 'Front row concert', steps: 6 },
  { postcard: 'dinner', title: 'The tasting menu', steps: 4 },
  { postcard: 'sofa', title: 'A sofa we both love', steps: 12 },
] as const;

const ready: string[] = ['', copy.dreamNew.unnamed, ...postcards.map((c) => c.title)];
/** Only a name that nobody typed is replaced. */
const named = (d: Draft, name: string) => (ready.includes(d.name.trim()) ? name : d.name);

export function withPostcard(d: Draft, c: (typeof postcards)[number]): Draft {
  return { name: named(d, c.title), picture: { kind: 'postcard', postcard: c.postcard }, steps: c.steps };
}
export function withPhoto(d: Draft, picture: ChosenPicture): Draft {
  return { ...d, name: named(d, copy.dreamNew.unnamed), picture };
}
