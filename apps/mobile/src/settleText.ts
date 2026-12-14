import { copy } from './copy';
import type { Outcome } from '@pact/core';

/** One partner's outcome line: Delivered, Rescued by {partner}, or Owes: {forfeit title}. */
export function outcomeText(outcome: Outcome, forfeitTitle: string | undefined, partnerName: string): string {
  if (outcome === 'delivered') return copy.settle.delivered;
  if (outcome === 'rescued') return copy.settle.rescuedBy(partnerName);
  return copy.settle.owes(forfeitTitle ?? copy.settle.owesFallback);
}
