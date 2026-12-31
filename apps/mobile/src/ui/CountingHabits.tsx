import { copy } from '../copy';
import type { HabitRow } from '../types';
import { Group, Row } from './Row';
import { Switch } from './Switch';

type CountingHabitsProps = {
  habits: HabitRow[];
  /** The habit being saved: it already shows its new state. */
  busy: string | null;
  onToggle: (habit: HabitRow) => void;
};

/** Your habits, each with a switch for whether it counts toward the Dream. */
export function CountingHabits({ habits, busy, onToggle }: CountingHabitsProps) {
  return (
    <Group>
      {habits.map((h) => (
        <Row key={h.id} label={h.what} detail={copy.dream.aWeek(h.target)}
          end={<Switch label={h.what} value={h.counts_toward_dream !== (busy === h.id)} disabled={busy !== null} onChange={() => onToggle(h)} />} />
      ))}
    </Group>
  );
}
