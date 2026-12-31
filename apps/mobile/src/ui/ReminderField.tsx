import { useState } from 'react';
import { copy } from '../copy';
import { Group, Row } from './Row';
import { Switch } from './Switch';
import { TimeField } from './TimeField';

const t = copy.habit;

/** A reminder and its time. Turned off and on again it still knows the time. */
export function ReminderField({ value, usual, onChange }: { value: string | null; usual: string; onChange: (time: string | null) => void }) {
  const [last, setLast] = useState(value ?? usual);
  return (
    <Group>
      <Row label={t.reminder} end={<Switch label={t.reminder} value={value !== null} onChange={(on) => onChange(on ? last : null)} />} />
      {value !== null && <TimeField label={t.reminderTime} value={value} onChange={(time) => { setLast(time); onChange(time); }} />}
    </Group>
  );
}
