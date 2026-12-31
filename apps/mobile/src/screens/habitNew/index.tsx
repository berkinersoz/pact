import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { copy } from '../../copy';
import { blanksOf, firstEmpty, madeBy, readDraft, readTry, writeDraft, writeTry, type Blank, type Draft } from '../../habitDraft';
import { useFreshHabits } from '../../queries';
import { partnerName } from '../../habitView';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { SealPromise } from '../../ui/SealPromise';
import { useBackButton } from '../../useBackButton';
import { useHabitWorld, type HabitWorld } from '../../useHabitWorld';
import { Blanks } from './Blanks';
import { ReadBack } from './ReadBack';
import { Sealed } from './Sealed';
import { Settings } from './Settings';
import { Start } from './Start';
import { useSend } from './useSend';

const t = copy.habitNew;
type Part = 'start' | Blank | 'read' | 'settings' | 'seal' | 'sealed';

/** A new habit: one sentence, its settings, and your half of the seal. `dream`: the name of one still being made. */
export function HabitNew({ dream }: { dream?: string }) {
  const { world: now, failed, retry } = useHabitWorld();
  // When your partner leaves everything loads again. What you are writing stays on screen meanwhile.
  const last = useRef<HabitWorld | null>(null);
  useEffect(() => { if (now) last.current = now; });
  const world = now ?? last.current;
  const fresh = useFreshHabits();
  const userId = world?.userId;
  /** What was typed last time, once the phone has looked. */
  const [kept, setKept] = useState<{ draft: Draft | null } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let gone = false;
    const look = async () => {
      const [draft, lost] = await Promise.all([readDraft(userId), readTry(userId)]);
      // A try whose answer never came: if it did make the habit, its sentence is done. Offline, sealing looks again.
      const made = lost && await fresh().then((habits) => madeBy(lost, habits, userId) !== null).catch(() => null);
      if (made) await writeDraft(userId, null).catch(() => {});
      if (made !== null) await writeTry(userId, null).catch(() => {});
      if (!gone) setKept({ draft: made ? null : draft });
    };
    void look();
    return () => { gone = true; };
  }, [userId]);
  if (failed && !world) return <LoadFailed onRetry={retry} />;
  return world && kept ? <Flow world={world} kept={kept.draft} making={dream} /> : <Loading />;
}

function Flow({ world, kept, making }: { world: HabitWorld; kept: Draft | null; making?: string }) {
  const router = useRouter();
  const alone = !world.partner;
  const partner = alone ? null : partnerName(world);
  const usual = world.members.find((m) => m.user_id === world.userId)?.reminder_time.slice(0, 5) ?? '20:30';
  const [draft, setDraft] = useState<Draft>(kept ?? { what: '', cue: '', identity: '', favour: '', target: 4, reminder: usual, counts: true });
  const [part, setPart] = useState<Part>(kept ? firstEmpty(kept, alone) ?? 'read' : 'start');
  const [began] = useState({ alone });
  const [habitId, setHabitId] = useState<string | null>(null);
  const { send, problem } = useSend(world);

  const change = (next: Draft) => { setDraft(next); void writeDraft(world.userId, next).catch(() => {}); };
  const dream = making || (world.dreams.find((d) => d.status === 'active') ?? world.dreams.find((d) => d.status === 'waiting'))?.name || null;

  // Your partner can join or leave meanwhile: the favour then becomes a blank to fill in, or goes.
  const empty = firstEmpty(draft, alone);
  const needsAll = part === 'read' || part === 'settings' || part === 'seal';
  const shown: Part = habitId ? part : needsAll && empty ? empty : part === 'favour' && alone ? empty ?? 'read' : part;
  if (shown !== part) setPart(shown);
  const fold = () => setPart(empty ? 'start' : 'read');
  const blanks = blanksOf(alone);
  const at = blanks.indexOf(shown as Blank);
  const close = () => router.back();
  const toBack: Partial<Record<Part, () => void>> = { settings: () => setPart('read'), seal: () => setPart('settings') };
  useBackButton(at >= 0 ? (at > 0 ? () => setPart(blanks[at - 1]!) : fold) : toBack[shown] ?? null);

  // After sealing nothing of the draft may be written again.
  const sent = useRef(false);
  const seal = async () => {
    if (sent.current) return false;
    const id = await send(draft, draft.counts && dream !== null);
    if (!id) return false;
    sent.current = true;
    setHabitId(id);
    void writeDraft(world.userId, null).catch(() => {});
    return true;
  };

  if (shown === 'sealed') {
    const first = world.habits.find((h) => h.id === habitId)?.active_from;
    return <Sealed partner={partner} tomorrow={!!first && first > world.today} back={making ? t.toDream : copy.habitDone.back} onBack={close}
      onMore={() => router.replace((partner ? `/habit/${habitId}` : '/onboarding/invite') as never)} />;
  }
  if (shown === 'seal') {
    return <SealPromise title={t.sealTitle} heading={t.promise} what={draft.what.trim()} cue={draft.cue.trim()} identity={draft.identity.trim()} who="you" problem={problem}
      onBack={toBack.seal} onClose={close} onSeal={seal} onCovered={() => setPart('sealed')} />;
  }
  if (shown === 'settings') {
    return <Settings draft={draft} partner={partner} dream={dream} usual={usual} onChange={change} onGo={setPart}
      onBack={toBack.settings!} onNext={() => setPart('seal')} onClose={close} />;
  }
  if (shown === 'read') return <ReadBack draft={draft} partner={partner} onGo={setPart} onNext={() => setPart('settings')} onClose={close} />;
  if (shown === 'start') return <Start draft={draft} partner={partner} onGo={setPart} onNext={() => setPart(empty ?? 'what')} onClose={close} />;
  return <Blanks draft={draft} blank={shown} partner={partner} partnerId={world.partner?.user_id ?? null} menu={world.favours} notice={began.alone && partner && shown === 'favour' ? t.joined(partner) : null}
    onChange={change} onGo={setPart} onFold={fold} />;
}
