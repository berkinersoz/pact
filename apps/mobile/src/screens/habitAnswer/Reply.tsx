import { MONEY_WORDS } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { copy } from '../../copy';
import { favourChoice } from '../../habitDraft';
import { differences, mixTerms, termsOf, type Part, type Side, type Terms } from '../../habitOffers';
import { habitName, nextWeekDay, partnerName, type Ask } from '../../habitView';
import { Bubble } from '../../ui/Bubble';
import { Button } from '../../ui/Button';
import { ChoicePair } from '../../ui/ChoicePair';
import { FavourPicker } from '../../ui/FavourPicker';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import type { HabitVersion } from '../../useHabitAnswer';
import type { HabitWorld } from '../../useHabitWorld';
import { Problems } from './Suggest';

const t = copy.habitAnswer;

type ReplyProps = {
  world: HabitWorld; ask: Ask; busy: boolean; problem: string | null; gone: boolean;
  onSeal: () => void;
  /** `kept`: nothing changes, both of you agreed on this before. */
  onSend: (version: HabitVersion, kept: boolean) => void;
};

/** Your partner's version beside yours, or beside what you both sealed. Theirs is chosen until you pick otherwise. */
export function Reply({ world, ask: { kind, habit, offer, mine }, busy, problem, gone, onSeal, onSend }: ReplyProps) {
  const router = useRouter();
  const [picks, setPicks] = useState<Partial<Record<Part, Side>>>({});
  const [other, setOther] = useState('');
  const name = partnerName(world);
  const own = habit.user_id === world.userId;
  const change = kind === 'change';
  const yours = termsOf(mine ?? habit), theirs = termsOf(offer);
  const rows = differences(yours, theirs);
  const chosen = mixTerms(yours, theirs, picks);
  const row = (id: string) => world.favours.find((f) => f.id === id);
  // A favour one of you took off the menu can't be used again: another one takes its place.
  const missing = row(chosen.favourId)?.removed_by !== null;
  const allTheirs = !missing && rows.every((part) => picks[part] !== 'yours');
  const kept = change && !missing && rows.every((part) => picks[part] === 'yours');

  const words: Record<Part, (v: Terms) => string> = {
    target: (v) => copy.habit.timesX(v.target), cue: (v) => v.cue, favourId: (v) => row(v.favourId)?.title ?? '',
  };
  const labels: Record<Part, string> = { target: t.howOften, cue: t.when, favourId: own ? copy.habit.ifYours(name) : copy.habit.ifTheirs(name) };
  const label = allTheirs ? t.sealIdea(name) : kept ? t.keep : copy.dreamAnswer.sendBack(name);
  return (
    <Screen title={habitName(habit)} onClose={() => router.back()}
      footer={
        <>
          <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
            {allTheirs ? copy.dreamAnswer.allTheirs(name) : kept ? t.keptLine : copy.dreamAnswer.someYours(name)}
          </Text>
          <Button kind="primary" label={label} loading={busy} disabled={missing && (!other.trim() || MONEY_WORDS.test(other))}
            onPress={() => {
              if (allTheirs) onSeal();
              else onSend({ target: chosen.target, cue: chosen.cue, favour: missing ? favourChoice(other, world.favours) : { id: chosen.favourId } }, kept);
            }} />
        </>
      }>
      <Problems problem={problem} gone={gone && missing} />
      <Text variant="display" accessibilityRole="header">{copy.today.idea(name)}</Text>
      {offer.note && <Bubble words={offer.note} />}
      {rows.map((part) => (
        <ChoicePair key={part} label={labels[part]} partner={name} yoursName={change ? t.now : undefined}
          yours={<Text variant="item">{words[part](yours)}</Text>} theirs={<Text variant="item">{words[part](theirs)}</Text>}
          yoursLabel={words[part](yours)} theirsLabel={words[part](theirs)}
          value={picks[part] ?? 'theirs'} onChange={(side) => setPicks({ ...picks, [part]: side })} />
      ))}
      {missing && <FavourPicker value={other} menu={world.favours} partner={world.partner} onChange={setOther} />}
      <Text variant="body" tone="muted">{change ? t.fromNext(nextWeekDay(world)) : own ? t.restYours : t.restTheirs(name)}</Text>
    </Screen>
  );
}
