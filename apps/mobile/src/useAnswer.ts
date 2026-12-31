import { useState } from 'react';
import type { ApiFailure } from './api';
import type { Version } from './dreamOffers';
import { errorMessage } from './errors';
import { useApiMutation } from './queries';
import type { DreamOfferRow } from './types';

/** Answers one offer, the one on screen: a yes to it, or a version of your own. */
export function useAnswer(offer: DreamOfferRow, onChanged: () => void, onFailed?: () => void) {
  const [done, setDone] = useState<'agreed' | 'sent' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const say = useApiMutation<unknown, { dreamId: string; offerId: string }>('agreeDream');
  const back = useApiMutation<{ status: 'agreed' | 'sent' }, Version & { dreamId: string; seenOfferId: string; note?: string }>('sendDreamOffer');
  const onError = (e: ApiFailure) => {
    onFailed?.();
    if (e.code === 'changed') onChanged();
    else setProblem(errorMessage(e));
  };
  return {
    done, problem, busy: say.isPending || back.isPending,
    agree: () => {
      setProblem(null);
      say.mutate({ dreamId: offer.dream_id, offerId: offer.id }, { onSuccess: () => setDone('agreed'), onError });
    },
    send: (version: Version, note?: string) => {
      setProblem(null);
      back.mutate({ dreamId: offer.dream_id, seenOfferId: offer.id, ...version, ...(note ? { note } : {}) }, { onSuccess: (r) => setDone(r.status), onError });
    },
  };
}
