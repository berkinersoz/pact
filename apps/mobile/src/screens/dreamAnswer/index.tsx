import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { copy } from '../../copy';
import { dreamStage, type DreamStage } from '../../dreamView';
import type { DreamOfferRow, DreamRow } from '../../types';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { useAnswer } from '../../useAnswer';
import { useDreamWorld, type DreamWorld } from '../../useDreamWorld';
import { Gone } from '../dreamEdit/Gone';
import { Agreed } from './Agreed';
import { Ask } from './Ask';
import { Reply } from './Reply';
import { Sent } from './Sent';

type Question = { dream: DreamRow; offer: DreamOfferRow; mine: DreamRow | DreamOfferRow | null };

/** What your partner asks of you, or null. On the way, your side of it is the number you two have now. */
function questionOf(stage: DreamStage, userId: string): Question | null {
  if (stage.kind === 'asked' || stage.kind === 'reply') return { dream: stage.dream, offer: stage.offer, mine: stage.mine };
  if (stage.kind === 'active' && stage.offer && stage.offer.from_user !== userId) return { dream: stage.dream, offer: stage.offer, mine: stage.dream };
  return null;
}

/** Answer your partner: a new Dream, their changes to yours, or another number of steps. */
export function DreamAnswer({ changed = false }: { changed?: boolean }) {
  const { world, failed, retry } = useDreamWorld();
  const [first, setFirst] = useState<Question | null>(null);
  const [answered, setAnswered] = useState<Question | null>(null);
  const [stale, setStale] = useState(changed);
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const now = questionOf(dreamStage(world, world.userId), world.userId);
  if (!first && now) setFirst(now);
  // The question goes away as soon as it is answered, so the ending keeps the one it belongs to.
  const shown = answered ?? now;
  const notice = stale || (first && now && now.offer.id !== first.offer.id && !answered) ? copy.errors.changed : undefined;
  if (!shown) return <Gone notice={notice} />;
  return <Answer key={shown.offer.id} world={world} question={shown} notice={notice} onChanged={() => setStale(true)} onAnswered={() => setAnswered(shown)}
    onFailed={() => setAnswered(null)} />;
}

type AnswerProps = { world: DreamWorld; question: Question; notice?: string; onChanged: () => void; onAnswered: () => void; onFailed: () => void };

function Answer({ world, question: { dream, offer, mine }, notice, onChanged, onAnswered, onFailed }: AnswerProps) {
  const router = useRouter();
  const running = dream.status === 'active';
  const answer = useAnswer(offer, onChanged, onFailed);
  const begun = { ...answer, agree: () => { onAnswered(); answer.agree(); }, send: (...a: Parameters<typeof answer.send>) => { onAnswered(); answer.send(...a); } };
  const over = running && answer.done !== null;
  // For a Dream on the way the tab says it all.
  useEffect(() => { if (over) router.back(); }, [over, router]);
  if (over) return <Loading />;
  if (answer.done === 'agreed') return <Agreed />;
  if (answer.done === 'sent') return <Sent partner={world.partner?.display_name ?? copy.partner} />;
  return mine
    ? <Reply world={world} dream={dream} mine={mine} offer={offer} answer={begun} notice={notice} />
    : <Ask world={world} offer={offer} answer={begun} notice={notice} />;
}
