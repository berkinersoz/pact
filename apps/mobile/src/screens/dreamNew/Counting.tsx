import { copy } from '../../copy';
import type { HabitRow } from '../../types';
import { CountingHabits } from '../../ui/CountingHabits';
import { Problem } from '../../ui/Problem';
import { Text } from '../../ui/Text';
import type { useCountingToggle } from '../../useCountingToggle';

const t = copy.dreamNew;

/** Which of your habits bring the steps. Your partner picks their own. */
export function Counting({ habits, partner, counting }: { habits: HabitRow[]; partner: string; counting: ReturnType<typeof useCountingToggle> }) {
  return (
    <>
      <Text variant="display" accessibilityRole="header">{t.countingQuestion}</Text>
      <Text variant="body" tone="muted">{t.countingLine}</Text>
      {habits.length > 0 ? (
        <>
          <Text variant="heading" accessibilityRole="header">{copy.yours}</Text>
          <CountingHabits habits={habits} busy={counting.busy} onToggle={counting.toggle} />
        </>
      ) : <Text variant="body">{t.noHabits}</Text>}
      {counting.problem && <Problem message={counting.problem} />}
      <Text variant="body" tone="muted">{t.theyPick(partner)}</Text>
    </>
  );
}
