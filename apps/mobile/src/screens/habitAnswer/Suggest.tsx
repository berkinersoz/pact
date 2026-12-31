import { LINE_MAX, MONEY_WORDS, TEXT_MAX } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { favourChoice } from '../../habitDraft';
import { promiseParts } from '../../habitSentence';
import { partnerName, type Ask } from '../../habitView';
import type { HabitVersion } from '../../useHabitAnswer';
import type { HabitWorld } from '../../useHabitWorld';
import { useBackButton } from '../../useBackButton';
import { Button } from '../../ui/Button';
import { Chip } from '../../ui/Chip';
import { FavourPicker } from '../../ui/FavourPicker';
import { Problem } from '../../ui/Problem';
import { RepeatField } from '../../ui/RepeatField';
import { Screen } from '../../ui/Screen';
import { Sentence } from '../../ui/Sentence';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { spacing } from '../../ui/theme';
import { useOwnWords } from '../../ui/useOwnWords';

const t = copy.habitAnswer;

type SuggestProps = {
  world: HabitWorld; ask: Ask; busy: boolean; problem: string | null;
  /** Their favour isn't on the menu any more. */
  gone: boolean;
  onBack?: () => void; onSeal: () => void; onSend: (version: HabitVersion, note?: string) => void;
};

/** Your version of your partner's habit. What it is and who they become stay theirs. */
export function Suggest({ world, ask: { habit, offer }, busy, problem, gone, onBack, onSeal, onSend }: SuggestProps) {
  const router = useRouter();
  useBackButton(onBack ?? null);
  const name = partnerName(world);
  const theirs = gone ? '' : world.favours.find((f) => f.id === offer.favour_id)?.title ?? '';
  const [target, setTarget] = useState(offer.target);
  const [cue, setCue] = useState(offer.cue);
  const [favour, setFavour] = useState(theirs);
  const [note, setNote] = useState('');

  const cues: string[] = [offer.cue, ...copy.habitNew.cue.ideas.filter((idea) => idea !== offer.cue)];
  const own = useOwnWords(cue, cues, setCue);
  const same = !gone && target === offer.target && cue.trim() === offer.cue && favour.trim() === theirs;
  const ok = cue.trim() !== '' && favour.trim() !== '' && !MONEY_WORDS.test(favour);
  const send = () => onSend({ target, cue: cue.trim(), favour: favour.trim() === theirs && !gone ? { id: offer.favour_id! } : favourChoice(favour, world.favours) }, note.trim());
  return (
    <Screen title={t.suggest} onBack={onBack} onClose={() => router.back()}
      footer={<Button kind="primary" label={same ? t.asIs : t.send(name)} loading={busy} disabled={!ok} onPress={same ? onSeal : send} />}>
      <Problems problem={problem} gone={gone} />
      <Sentence parts={promiseParts({ ...habit, cue })} size="heading" />
      <RepeatField value={target} onChange={setTarget} detail={t.wrote(name, offer.target)} />
      <View style={styles.part}>
        <Text variant="bodyStrong">{t.when}</Text>
        <View style={styles.chips}>{cues.map((idea) => <Chip key={idea} label={idea} selected={idea === cue} onPress={() => own.pick(idea)} />)}</View>
        <TextField label={t.ownCue} value={own.field} onChange={own.type} maxLength={TEXT_MAX} />
      </View>
      <View style={styles.part}>
        <Text variant="bodyStrong">{copy.habit.ifTheirs(name)}</Text>
        <FavourPicker value={favour} first={theirs} menu={world.favours} partner={world.partner} onChange={setFavour} />
      </View>
      <TextField label={copy.dreamAnswer.lineFor(name)} value={note} onChange={setNote} placeholder={copy.dreamAnswer.linePlaceholder} maxLength={LINE_MAX} />
    </Screen>
  );
}

export function Problems({ problem, gone }: { problem: string | null; gone: boolean }) {
  const said = gone ? copy.errors.favour_not_active : problem;
  return said === null ? null : <Problem message={said} />;
}

const styles = StyleSheet.create({ part: { gap: spacing.md }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
