import { copy } from './copy';
import type { SentencePart } from './ui/Sentence';

const t = copy.habit;
type Words = { what: string; cue: string; identity: string };

/** "I will read 10 pages, after dinner so that I can become a reader", with its blanks. */
export const promiseParts = (d: Words): SentencePart[] => [
  { text: `${t.iWill} ` }, { id: 'what', value: d.what, placeholder: copy.habitNew.what.placeholder },
  { text: ', ' }, { id: 'cue', value: d.cue, placeholder: copy.habitNew.cue.placeholder },
  { text: ` ${t.become} ` }, { id: 'identity', value: d.identity, placeholder: copy.habitNew.identity.placeholder },
];

/** "If my week slips, Sam gets breakfast in bed". */
export const favourParts = (partner: string, favour: string): SentencePart[] => [
  { text: `${t.ifMine(partner)} ` }, { id: 'favour', value: favour, placeholder: copy.habitNew.favour.placeholder },
];
