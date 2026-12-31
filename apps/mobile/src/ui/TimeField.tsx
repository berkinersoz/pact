import DateTimePicker from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import { copy } from '../copy';
import { Button } from './Button';
import { Text } from './Text';
import { spacing, useTheme } from './theme';

const DAY = 24 * 60;
const two = (n: number) => String(n).padStart(2, '0');

/** The nearest time on a step, within the same day: 18:07 is 18:00 in quarters, 23:55 is 23:45. */
export function snapTime(time: string, step: 1 | 15): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const at = Math.min(DAY - step, Math.round((h * 60 + m) / step) * step);
  return `${two(Math.floor(at / 60))}:${two(at % 60)}`;
}

type TimeFieldProps = {
  label: string;
  detail?: string;
  /** 'HH:MM' */
  value: string;
  step?: 1 | 15;
  onChange: (time: string) => void;
};

/** A time of day, set with the phone's own picker. The picker has no quarter-hour steps, so the value snaps to them. */
export function TimeField({ label, detail, value, step = 1, onChange }: TimeFieldProps) {
  const p = useTheme();
  const scheme = useColorScheme();
  const [open, setOpen] = useState(false);
  const [hours = 0, minutes = 0] = value.split(':').map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  const choose = (_: unknown, picked: Date) => {
    setOpen(false);
    onChange(snapTime(`${picked.getHours()}:${picked.getMinutes()}`, step));
  };
  const picker = { value: date, mode: 'time', onValueChange: choose, is24Hour: true, locale: 'en-GB', accentColor: p.you } as const;
  return (
    <View style={styles.row}>
      <View style={styles.words}>
        <Text variant="bodyStrong">{label}</Text>
        {detail !== undefined && <Text variant="small" tone="muted">{detail}</Text>}
      </View>
      {process.env.EXPO_OS === 'ios' ? (
        <DateTimePicker {...picker} display="compact" themeVariant={scheme === 'dark' ? 'dark' : 'light'} />
      ) : (
        <>
          <Button label={value} a11yLabel={copy.schedule.timeIs(label, value)} kind="pill" onPress={() => setOpen(true)} />
          {open && <DateTimePicker {...picker} presentation="dialog" onDismiss={() => setOpen(false)} />}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  words: { flex: 1, gap: 2 },
});
