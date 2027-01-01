import { copy } from '../copy';
import { habitName } from '../habitView';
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
        <Row key={h.id} label={habitName(h)} detail={copy.dream.aWeek(h.target)}
          end={<Switch label={habitName(h)} value={h.counts_toward_dream !== (busy === h.id)} disabled={busy !== null} onChange={() => onToggle(h)} />} />
      ))}
    </Group>
  );
}
