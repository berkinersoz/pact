import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import { copy } from '../../copy';
import { sayDay } from '../../dates';
import { arrival } from '../../dreamView';
import { errorMessage } from '../../errors';
import { useStoredPicture, type ChosenPhoto, type PicturePayload } from '../../picture';
import { useApiMutation } from '../../queries';
import { Button } from '../../ui/Button';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { PhotoProblem } from '../../ui/PicturePicker';
import { PlacePhoto } from '../../ui/PlacePhoto';
import { Screen } from '../../ui/Screen';
import { Steps } from '../../ui/Steps';
import { canCount, useCountingToggle } from '../../useCountingToggle';
import { useDreamWorld, type DreamWorld } from '../../useDreamWorld';
import { usePhotoChoice } from '../../usePhotoChoice';
import { Counting } from './Counting';
import { blank, withPhoto } from './draft';
import { HowFar } from './HowFar';
import { Name } from './Name';
import { Sign } from './Sign';

const t = copy.dreamNew;
type Part = 'name' | 'steps' | 'counting' | 'sign';

/** A new Dream in four steps: what, how far, which habits, and both names. */
export function DreamNew() {
  const { world, failed, retry } = useDreamWorld();
  if (failed) return <LoadFailed onRetry={retry} />;
  return world ? <Flow world={world} /> : <Loading />;
}

function Flow({ world }: { world: DreamWorld }) {
  const router = useRouter();
  const [draft, setDraft] = useState(blank);
  const [part, setPart] = useState<Part>('name');
  const [placing, setPlacing] = useState<ChosenPhoto | null>(null);
  const photo = usePhotoChoice((uri) => setPlacing({ kind: 'photo', uri, x: 0.5, y: 0.5, zoom: 1 }));
  const counting = useCountingToggle();
  const sending = useSend(world);

  // One Dream at a time can be on its way. Any other is saved, and its habits are picked when it is sent.
  // Once it is sent, the Dream on its way is this one.
  const free = !world.dreams.some((d) => d.status === 'active' || d.status === 'waiting');
  const partner = world.partner && (free || sending.asking || sending.sent) ? world.partner.display_name : null;
  const parts: Part[] = partner ? ['name', 'steps', 'counting', 'sign'] : ['name', 'steps', 'sign'];
  const at = Math.max(0, parts.indexOf(part));
  const go = (by: 1 | -1) => setPart(parts[at + by] ?? 'name');
  const toDream = () => router.dismissTo('/(tabs)/dream' as never);

  const back = placing ? () => setPlacing(null) : sending.sent ? toDream : at > 0 ? () => { if (!sending.busy) go(-1); } : null;
  const latestBack = useRef(back);
  useEffect(() => { latestBack.current = back; });
  useEffect(() => {
    // Android's back button goes one step back too, instead of dropping the whole Dream.
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latestBack.current?.();
      return latestBack.current !== null;
    });
    return () => sub.remove();
  }, []);

  if (placing) {
    return (
      <Screen onBack={() => setPlacing(null)}
        footer={<Button label={t.usePhoto} kind="primary" onPress={() => { setDraft(withPhoto(draft, placing)); setPlacing(null); }} />}>
        <PlacePhoto photo={placing} partner={world.partner?.display_name ?? null} onChange={setPlacing} onAnother={() => void photo.choose()} />
        <PhotoProblem photo={photo} />
      </Screen>
    );
  }

  const mine = world.habits.filter((h) => h.user_id === world.userId && canCount(h));
  const theirs = world.habits.filter((h) => h.user_id !== world.userId && canCount(h));
  const count = (list: typeof mine) => list.filter((h) => h.counts_toward_dream).length;
  const arrives = sayDay(arrival(world.couple, world.weeks, { steps: draft.steps, taken: 0 }, world.today), world.today);
  const name = draft.name.trim();

  const footer = {
    name: <Button label={name && !draft.picture ? t.needsPicture : t.next} kind="primary" disabled={!name || !draft.picture} onPress={() => go(1)} />,
    steps: <Button label={t.next} kind="primary" onPress={() => go(1)} />,
    counting: <Button label={mine.length > 0 && count(mine) === 0 ? t.pickOne : t.next} kind="primary"
      disabled={(mine.length > 0 && count(mine) === 0) || counting.busy !== null} onPress={() => go(1)} />,
    sign: sending.sent
      ? <Button label={t.seePath} kind="primary" onPress={toDream} />
      : <Button label={partner ? t.send(partner) : t.save} kind="primary" loading={sending.busy}
          onPress={() => { void sending.send({ ...draft, name }, partner !== null).then((ok) => { if (ok && !partner) toDream(); }); }} />,
  }[parts[at]!];

  return (
    <Screen onBack={at > 0 && !sending.sent ? () => { if (!sending.busy) go(-1); } : undefined} onClose={at === 0 ? () => router.back() : undefined}
      middle={<Steps at={at + 1} of={parts.length} />} footer={footer}>
      {parts[at] === 'name' && <Name draft={draft} onChange={setDraft} photo={photo}
        onPhoto={() => { if (draft.picture?.kind === 'photo') setPlacing(draft.picture); else void photo.choose(); }} />}
      {parts[at] === 'steps' && <HowFar draft={draft} arrives={arrives} onChange={(steps) => setDraft({ ...draft, steps })} />}
      {parts[at] === 'counting' && <Counting habits={mine} partner={partner!} counting={counting} />}
      {parts[at] === 'sign' && (
        <Sign name={name} picture={draft.picture!} steps={draft.steps} arrives={arrives} counting={[count(mine), count(theirs)]}
          you={world.members.find((m) => m.user_id === world.userId)?.display_name ?? copy.dream.you} partner={partner} sent={sending.sent} problem={sending.problem} />
      )}
    </Screen>
  );
}

type Version = { name: string; steps: number; picture: PicturePayload };

/** Photo, Dream, then the question to the partner. A second try goes on where the first one stopped. */
function useSend(world: DreamWorld) {
  const store = useStoredPicture(world.couple.id, world.userId);
  const save = useApiMutation<{ dreamId: string }, Version & { dreamId?: string }>('saveDream');
  const offer = useApiMutation<unknown, Version & { dreamId: string; seenOfferId: null }>('sendDreamOffer');
  const dreamId = useRef<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  /** The question is on its way: the Dream may show up as waiting before the answer is here. */
  const [asking, setAsking] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function send(draft: typeof blank, ask: boolean): Promise<boolean> {
    if (busy || !draft.picture) return false;
    setBusy(true);
    setAsking(ask);
    setProblem(null);
    try {
      let picture: PicturePayload;
      try {
        picture = await store(draft.picture);
      } catch {
        setProblem(copy.photo.failed);
        return false;
      }
      const version = { name: draft.name, picture, steps: draft.steps };
      if (!dreamId.current || !ask) {
        dreamId.current = (await save.mutateAsync(dreamId.current ? { ...version, dreamId: dreamId.current } : version)).dreamId;
      }
      if (ask) {
        await offer.mutateAsync({ ...version, dreamId: dreamId.current, seenOfferId: null });
        setSent(true);
      }
      return true;
    } catch (e) {
      setProblem(errorMessage(e));
      return false;
    } finally {
      setAsking(false);
      setBusy(false);
    }
  }
  return { send, busy, asking, sent, problem };
}
