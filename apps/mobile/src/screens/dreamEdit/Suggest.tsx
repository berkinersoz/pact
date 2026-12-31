import { LINE_MAX } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { copy } from '../../copy';
import { sayDay } from '../../dates';
import { arrival, dreamStage } from '../../dreamView';
import { useStoredPicture } from '../../picture';
import type { DreamOfferRow } from '../../types';
import { Button } from '../../ui/Button';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { TextField } from '../../ui/TextField';
import { useDreamWorld, type DreamWorld } from '../../useDreamWorld';
import { useMounted } from '../../useMounted';
import { useAnswer } from '../../useAnswer';
import { Agreed } from '../dreamAnswer/Agreed';
import { Sent } from '../dreamAnswer/Sent';
import { changesOf, draftOf, DreamForm, finish } from './fields';
import { Gone } from './Gone';

const t = copy.dreamAnswer;

/** Your own version of a Dream your partner sent. */
export function DreamSuggest() {
  const { world, failed, retry } = useDreamWorld();
  const [offer, setOffer] = useState<DreamOfferRow | null>(null);
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const stage = dreamStage(world, world.userId);
  const now = stage.kind === 'asked' || stage.kind === 'reply' ? stage.offer : null;
  if (!offer && now) setOffer(now);
  const shown = offer ?? now;
  return shown ? <Suggest world={world} offer={shown} /> : <Gone />;
}

function Suggest({ world, offer }: { world: DreamWorld; offer: DreamOfferRow }) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(offer));
  const [note, setNote] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);
  const [storing, setStoring] = useState(false);
  const store = useStoredPicture(world.couple.id, world.userId);
  const mounted = useMounted();
  const answer = useAnswer(offer, () => router.replace('/dream/answer?changed=1' as never));
  const partner = world.partner?.display_name ?? copy.partner;
  const { look, steps } = changesOf(draft, offer);

  if (answer.done === 'agreed') return <Agreed />;
  if (answer.done === 'sent') return <Sent partner={partner} />;

  const send = async () => {
    setPhotoFailed(false);
    setStoring(true);
    const version = await finish(draft, offer, store).catch(() => null);
    if (!mounted.current) return; // closed: nothing was sent
    setStoring(false);
    if (version) answer.send(version, note.trim() || undefined);
    else setPhotoFailed(true);
  };
  return (
    <DreamForm title={t.suggest} row={offer} draft={draft} onChange={setDraft} taken={0} aside={copy.dreamEdit.wrote(partner, offer.steps)} partner={partner}
      arrives={sayDay(arrival(world.couple, world.weeks, { steps: draft.steps, taken: 0 }, world.today), world.today)} onClose={() => router.back()}
      footer={
        <>
          {(photoFailed || answer.problem) && <Problem message={photoFailed ? copy.photo.failed : answer.problem!} />}
          <Button label={look || steps ? copy.dream.sendTo(partner) : t.yesAsIs} kind="primary" loading={storing || answer.busy} disabled={!draft.name.trim()}
            onPress={() => { if (look || steps) void send(); else answer.agree(); }} />
        </>
      }>
      <TextField label={t.lineFor(partner)} value={note} onChange={setNote} placeholder={t.linePlaceholder} maxLength={LINE_MAX} />
    </DreamForm>
  );
}
