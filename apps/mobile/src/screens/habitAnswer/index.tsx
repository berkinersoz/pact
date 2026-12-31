import { useRouter } from 'expo-router';
import { useState } from 'react';
import { copy } from '../../copy';
import { asks, type Ask as Question } from '../../habitView';
import { Empty } from '../../ui/Empty';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { useHabitAnswer } from '../../useHabitAnswer';
import { useHabitWorld, type HabitWorld } from '../../useHabitWorld';
import { useMounted } from '../../useMounted';
import { Ask } from './Ask';
import { Ending, type End } from './Ending';
import { Reply } from './Reply';
import { Suggest } from './Suggest';

const t = copy.habitAnswer;

/** What your partner wants to know about one habit: their promise, their answer to yours, or a change. */
export function HabitAnswer({ id }: { id: string }) {
  const { world, failed, retry } = useHabitWorld();
  const [first, setFirst] = useState<Question | null>(null);
  const [answered, setAnswered] = useState<Question | null>(null);
  const [stale, setStale] = useState(false);
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const now = asks(world).find((a) => a.habit.id === id) ?? null;
  if (!first && now) setFirst(now);
  // The question goes away as soon as it is answered, so the ending keeps the one it belongs to.
  const shown = answered ?? now;
  const notice = stale || (first && now && now.offer.id !== first.offer.id && !answered) ? copy.errors.changed : null;
  if (!shown) return <Gone notice={notice} />;
  return <Answer key={shown.offer.id} world={world} ask={shown} notice={notice} onChanged={() => setStale(true)} onAnswering={(on) => setAnswered(on ? shown : null)} />;
}

type AnswerProps = { world: HabitWorld; ask: Question; notice: string | null; onChanged: () => void; onAnswering: (on: boolean) => void };

function Answer({ world, ask, notice, onChanged, onAnswering }: AnswerProps) {
  const router = useRouter();
  const mounted = useMounted();
  const { problem, busy, seal, send } = useHabitAnswer(ask, onChanged);
  const [suggesting, setSuggesting] = useState(false);
  const [end, setEnd] = useState<End | null>(null);

  /** Holds on to the question while its answer is on the way. */
  const keep = async <T,>(answer: Promise<T | null>): Promise<T | null> => {
    onAnswering(true);
    const said = await answer;
    if (said === null) onAnswering(false);
    return said;
  };
  const finish = (said: End | null) => { if (said) setEnd(said); };

  if (end) return <Ending end={end} ask={ask} world={world} />;
  const favour = world.favours.find((f) => f.id === ask.offer.favour_id);
  const gone = !favour || favour.removed_by !== null;
  const shared = { world, ask, busy, problem: problem ?? notice, gone };
  const sealNow = async () => finish(await keep(seal()));
  if (ask.kind !== 'seal' || ask.habit.user_id === world.userId) {
    return <Reply {...shared} onSeal={() => void sealNow()}
      onSend={(v, kept) => void keep(send(v)).then((said) => { if (!mounted.current) return; if (said && kept) router.back(); else finish(said); })} />;
  }
  if (suggesting || gone) {
    return <Suggest {...shared} onBack={gone ? undefined : () => setSuggesting(false)} onSeal={() => void sealNow()}
      onSend={(v, note) => void keep(send(v, note)).then(finish)} />;
  }
  return <Ask {...shared} favour={favour.title} onSeal={async () => (await keep(seal())) !== null} onCovered={() => setEnd('sealed')} onSuggest={() => setSuggesting(true)} />;
}

/** It was answered, taken back or let go in the meantime. */
function Gone({ notice }: { notice: string | null }) {
  const router = useRouter();
  const back = () => router.back();
  return (
    <Screen onClose={back}>
      {notice !== null && <Problem message={notice} />}
      <Empty title={t.gone} line={t.goneLine} action={copy.habitDone.back} onAction={back} />
    </Screen>
  );
}
