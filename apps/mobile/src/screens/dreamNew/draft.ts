import { STEPS_DEFAULT } from '@pact/core';
import { copy } from '../../copy';
import type { ChosenPicture } from '../../picture';
import { postcards, type ReadyDream } from '../../postcards';

export type Draft = { name: string; picture: ChosenPicture | null; steps: number };
export const blank: Draft = { name: '', picture: null, steps: STEPS_DEFAULT };

const ready: string[] = ['', copy.dreamNew.unnamed, ...postcards.map((c) => c.title)];
/** Only a name that nobody typed is replaced. */
const named = (d: Draft, name: string) => (ready.includes(d.name.trim()) ? name : d.name);

export function withPostcard(d: Draft, c: ReadyDream): Draft {
  return { name: named(d, c.title), picture: { kind: 'postcard', postcard: c.postcard }, steps: c.steps };
}
export function withPhoto(d: Draft, picture: ChosenPicture): Draft {
  return { ...d, name: named(d, copy.dreamNew.unnamed), picture };
}
