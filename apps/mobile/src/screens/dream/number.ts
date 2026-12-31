import type { DreamRow } from '../../types';

/** Which Dream this is for the two of you: those you set off for before it, plus one. */
export function dreamNumber(dreams: DreamRow[], dream: DreamRow): number {
  return dreams.filter((d) => d.id !== dream.id && (d.status === 'arrived' || d.status === 'stopped')).length + 1;
}
