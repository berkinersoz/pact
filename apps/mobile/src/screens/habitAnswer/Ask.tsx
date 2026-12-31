import { useRouter } from 'expo-router';
import { copy } from '../../copy';
import { inSentence } from '../../habitDraft';
import { partnerName, type Ask as Question } from '../../habitView';
import { LinkButton } from '../../ui/LinkButton';
import { Group } from '../../ui/Row';
import { SealPromise } from '../../ui/SealPromise';
import { Text } from '../../ui/Text';
import { spacing } from '../../ui/theme';
import type { HabitWorld } from '../../useHabitWorld';

const t = copy.habitAnswer;

type AskProps = {
  world: HabitWorld; ask: Question; favour: string; problem: string | null;
  onSeal: () => Promise<boolean>; onCovered: () => void; onSuggest: () => void;
};

/** Your partner's promise, waiting for your half. */
export function Ask({ world, ask: { habit, offer }, favour, problem, onSeal, onCovered, onSuggest }: AskProps) {
  const router = useRouter();
  const name = partnerName(world);
  return (
    <SealPromise title={t.from(name)} heading={copy.today.sealHalf} what={habit.what} cue={offer.cue} identity={habit.identity} who="partner"
      problem={problem} onClose={() => router.back()} onSeal={onSeal} onCovered={onCovered}
      aside={(busy) => <LinkButton label={t.suggest} disabled={busy} onPress={onSuggest} />}>
      <Group>
        <Text variant="body" style={line}>{copy.habit.anyDays(offer.target)}</Text>
        <Text variant="body" style={line}>{`${copy.habit.ifTheirs(name)} `}<Text variant="bodyStrong">{inSentence(favour)}</Text></Text>
      </Group>
    </SealPromise>
  );
}

const line = { paddingVertical: spacing.md } as const;
