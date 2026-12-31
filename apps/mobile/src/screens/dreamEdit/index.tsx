import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ApiFailure } from '../../api';
import { copy } from '../../copy';
import { sayDay } from '../../dates';
import { differences, versionOf, type Version } from '../../dreamOffers';
import { arrival, dreamStage, takenSteps } from '../../dreamView';
import { errorMessage } from '../../errors';
import { useStoredPicture } from '../../picture';
import { useApiMutation, useFreshDreams } from '../../queries';
import type { DreamOfferRow, DreamRow } from '../../types';
import { Button } from '../../ui/Button';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Text } from '../../ui/Text';
import { useMounted } from '../../useMounted';
import { useDreamWorld, type DreamWorld } from '../../useDreamWorld';
import { changesOf, draftOf, DreamForm, finish, type Changes, type Draft } from './fields';
import { Gone } from './Gone';

const t = copy.dreamEdit;

/** Edit a Dream: saved, waiting for a yes, or on its way. */
export function DreamEdit({ dreamId }: { dreamId: string }) {
  const { world, failed, retry } = useDreamWorld();
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const dream = world.dreams.find((d) => d.id === dreamId && d.status !== 'arrived' && d.status !== 'stopped');
  return dream ? <Edit world={world} dream={dream} /> : <Gone />;
}

function Edit({ world, dream }: { world: DreamWorld; dream: DreamRow }) {
  const router = useRouter();
  const stage = dreamStage(world, world.userId);
  const open = 'offer' in stage && stage.dream.id === dream.id ? stage.offer : null;
  // Everything here is about the version that was open when this screen came up, until a newer one takes its place.
  const [{ row, seen, status }, setOpened] = useState(() => ({ row: startFrom(dream, open, world.userId), seen: open?.id ?? null, status: dream.status }));
  const [draft, setDraft] = useState(() => draftOf(row));
  const mounted = useMounted();
  const { busy, problem, save } = useSave(world, dream.id, { row, seen, status }, (now, keep) => {
    // Your partner changed the same thing: show theirs, and keep what you did to the rest.
    const next = startFrom(now, null, world.userId);
    setOpened({ row: next, seen, status });
    setDraft((d) => ({ name: keep.name ? d.name : next.name, steps: keep.steps ? d.steps : next.steps, picture: keep.picture ? d.picture : null }));
  }, mounted);

  const partner = world.partner?.display_name ?? null;
  const taken = takenSteps(world.weeks, dream.id);
  const running = status === 'active';
  const changes = changesOf(draft, row);
  const asks = running && changes.steps;
  const label = !asks ? (status === 'waiting' ? copy.dream.sendTo(partner ?? copy.partner) : t.save)
    : draft.steps === dream.steps ? t.keepSteps(draft.steps) : t.suggest(draft.steps, partner ?? copy.partner);
  return (
    <DreamForm title={copy.dream.edit} row={row} draft={draft} onChange={setDraft} taken={taken} aside={running ? t.taken(taken) : undefined} partner={partner}
      arrives={sayDay(arrival(world.couple, world.weeks, { steps: draft.steps, taken, started_on: dream.started_on }, world.today), world.today)} onClose={() => router.back()}
      footer={
        <>
          {problem !== null && <Problem message={problem} />}
          <Button label={label} kind="primary" loading={busy} disabled={!draft.name.trim() || !(changes.look || changes.steps)}
            onPress={() => {
              void save(draft, changes).then((end) => {
                if (!mounted.current) return; // closed while it was saving
                if (end === 'done') router.back();
                if (end === 'changed') router.replace('/dream/answer?changed=1' as never);
              });
            }} />
        </>
      }>
      {running && <Text variant="small" tone="muted">{`${t.rightAway} ${t.numberAsks(partner ?? copy.partnerStart, taken)}`}</Text>}
    </DreamForm>
  );
}

/** While it waits, your own version; on the way, the Dream with the number you last suggested. */
function startFrom(dream: DreamRow, open: DreamOfferRow | null, userId: string): DreamRow | DreamOfferRow {
  if (!open) return dream;
  if (dream.status === 'waiting') return open;
  return open.from_user === userId ? { ...dream, steps: open.steps } : dream;
}

type End = 'done' | 'changed' | 'failed';
type Opened = { row: DreamRow | DreamOfferRow; seen: string | null; status: DreamRow['status'] };

function useSave(world: DreamWorld, dreamId: string, { row, seen, status }: Opened, onNewer: (now: DreamRow, keep: Changes) => void, mounted: { current: boolean }) {
  const store = useStoredPicture(world.couple.id, world.userId);
  const readNow = useFreshDreams();
  const saveDream = useApiMutation<unknown, { dreamId: string } & Partial<Version>>('saveDream');
  const sendOffer = useApiMutation<unknown, Version & { dreamId: string; seenOfferId: string | null }>('sendDreamOffer');
  const lookSaved = useRef<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save(draft: Draft, changes: Changes): Promise<End> {
    if (busy) return 'failed';
    setBusy(true);
    setProblem(null);
    let half = false;
    try {
      const version = await finish(draft, row, store).catch(() => null);
      if (!version) {
        setProblem(copy.photo.failed);
        return 'failed';
      }
      if (!mounted.current) return 'failed'; // closed: nothing was sent
      if (status === 'waiting') {
        await sendOffer.mutateAsync({ dreamId, seenOfferId: seen, ...version }); // the API checks that this one is still open
        return 'done';
      }

      // The API takes a name or picture as it comes, so see first what your partner did to it since.
      const now = await readNow().then((rows) => rows.dreams.find((d) => d.id === dreamId) ?? null, () => undefined);
      if (now === undefined) {
        setProblem(copy.errors.network);
        return 'failed';
      }
      if (now?.status !== status) return 'changed';
      const latest = versionOf(now);
      const theirs = differences(versionOf(row), latest).filter((part) => differences(version, latest).includes(part));
      const clash = (part: 'name' | 'picture' | 'steps') => changes[part] && theirs.includes(part) && !(part === 'steps' && status === 'active');
      if (clash('name') || clash('picture') || clash('steps')) {
        const keep = { name: changes.name && !clash('name'), picture: changes.picture && !clash('picture'), steps: changes.steps && !clash('steps') };
        onNewer(now, { ...keep, look: keep.name || keep.picture });
        setProblem(copy.errors.changed);
        return 'failed';
      }

      const look = { ...(changes.name && { name: version.name }), ...(changes.picture && { picture: version.picture }) };
      if (status === 'saved') await saveDream.mutateAsync({ dreamId, ...look, ...(changes.steps && { steps: version.steps }) });
      else {
        // The name and picture are yours to change; the number is a question. A second try skips what is saved.
        const key = JSON.stringify(look);
        if (changes.look && lookSaved.current !== key) {
          await saveDream.mutateAsync({ dreamId, ...look });
          lookSaved.current = key;
        }
        half = changes.look;
        if (changes.steps) await sendOffer.mutateAsync({ dreamId, seenOfferId: seen, ...latest, ...look, steps: version.steps });
      }
      return 'done';
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'changed') return 'changed';
      setProblem(half ? t.numberFailed(errorMessage(e)) : errorMessage(e));
      return 'failed';
    } finally {
      setBusy(false);
    }
  }
  return { busy, problem, save };
}
