import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { copy } from '../../copy';
import { differences, mixOffers, versionOf, type Part, type Side } from '../../dreamOffers';
import { usePicture } from '../../picture';
import { postcards } from '../../postcards';
import type { DreamOfferRow, DreamRow } from '../../types';
import { Button } from '../../ui/Button';
import { ChoicePair } from '../../ui/ChoicePair';
import { THUMB } from '../../ui/DreamPicture';
import { Photo } from '../../ui/Photo';
import { PostcardArt } from '../../ui/Postcard';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import type { useAnswer } from '../../useAnswer';
import type { DreamWorld } from '../../useDreamWorld';
import { Bubble } from '../../ui/Bubble';

const t = copy.dreamAnswer;
type Row = DreamRow | DreamOfferRow;
type ReplyProps = { world: DreamWorld; dream: DreamRow; mine: Row; offer: DreamOfferRow; answer: ReturnType<typeof useAnswer>; notice?: string };

/** Your partner's changes beside yours. Theirs is chosen until you pick otherwise. */
export function Reply({ world, dream, mine, offer, answer, notice }: ReplyProps) {
  const router = useRouter();
  const [picks, setPicks] = useState<Partial<Record<Part, Side>>>({});
  const partner = world.partner?.display_name ?? copy.partner;
  const running = dream.status === 'active';
  const yours = versionOf(mine), theirs = versionOf(offer);
  const rows = differences(yours, theirs).filter((part) => !running || part === 'steps');
  const all = rows.every((part) => picks[part] !== 'yours');
  const show: Record<Part, (r: Row) => { words: string; content: ReactNode }> = {
    name: (r) => ({ words: r.name, content: <Text variant="item">{r.name}</Text> }),
    steps: (r) => ({ words: copy.dream.steps(r.steps), content: <Text variant="item">{copy.dream.steps(r.steps)}</Text> }),
    picture: (r) => ({ words: r.picture_kind === 'photo' ? t.ownPhoto : (postcards.find((c) => c.postcard === r.postcard)?.title ?? ''), content: <Thumb row={r} /> }),
  };
  return (
    <Screen title={dream.name} onClose={() => router.back()}
      footer={
        <>
          <Text variant="small" tone="muted" accessibilityLiveRegion="polite">{all ? t.allTheirs(partner) : running ? t.keptLine : t.someYours(partner)}</Text>
          <Button label={all ? t.yesToIdea(partner) : running ? copy.dreamEdit.keepSteps(mine.steps) : t.sendBack(partner)} kind="primary" loading={answer.busy}
            onPress={() => { if (all) answer.agree(); else answer.send(mixOffers(yours, theirs, picks)); }} />
        </>
      }>
      {notice !== undefined && <Problem message={notice} />}
      {answer.problem !== null && <Problem message={answer.problem} />}
      <Text variant="display" accessibilityRole="header">{t.idea(partner)}</Text>
      {offer.note && <Bubble words={offer.note} />}
      {rows.map((part) => {
        const a = show[part](mine), b = show[part](offer);
        return (
          <ChoicePair key={part} label={t.parts[part]} partner={partner} yours={a.content} theirs={b.content} yoursLabel={a.words} theirsLabel={b.words}
            value={picks[part] ?? 'theirs'} onChange={(side) => setPicks({ ...picks, [part]: side })} />
        );
      })}
    </Screen>
  );
}

function Thumb({ row }: { row: Row }) {
  const picture = usePicture(row);
  return picture.kind === 'photo' ? <Photo {...picture} {...THUMB} /> : <PostcardArt postcard={picture.postcard} />;
}
