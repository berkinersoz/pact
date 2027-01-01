import { copy } from '../../copy';
import type { HabitRow } from '../../types';
import { Button } from '../../ui/Button';
import { CountingHabits } from '../../ui/CountingHabits';
import { Problem } from '../../ui/Problem';
import { Text } from '../../ui/Text';
import type { useCountingToggle } from '../../useCountingToggle';

const t = copy.dreamNew;

/** Which of your habits bring the steps. Your partner picks their own. */
export function Counting({ habits, partner, counting, onNew }: {
  habits: HabitRow[]; /** Not there once you have three. */ onNew?: () => void; partner: string; counting: ReturnType<typeof useCountingToggle>;
}) {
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
      {onNew && <Button kind="light" icon="plus" label={t.newHabit} onPress={onNew} />}
      {counting.problem && <Problem message={counting.problem} />}
      <Text variant="body" tone="muted">{t.theyPick(partner)}</Text>
    </>
  );
}
