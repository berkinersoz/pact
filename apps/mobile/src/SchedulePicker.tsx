import { Pressable, StyleSheet, Text, View } from 'react-native';
import { copy } from './copy';
import { fromParts, MINUTES, toParts, WEEKDAYS, formatTime12 } from './schedule';
import { colors, styles as ui } from './ui';

export type Schedule = { weekday: number; time: string };

function Chip(props: { label: string; text: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ selected: props.selected }}
      onPress={props.onPress}
      style={[s.chip, props.selected && s.chipOn]}
    >
      <Text style={[s.chipText, props.selected && s.chipTextOn]}>{props.text}</Text>
    </Pressable>
  );
}

/** Settle-up day (Sunday = 0) and time on 15-minute steps, with plain components. */
export function SchedulePicker({ value, onChange }: { value: Schedule; onChange: (v: Schedule) => void }) {
  const { hour12, minute, pm } = toParts(value.time);
  const setTime = (h: number, m: number, p: boolean) => onChange({ ...value, time: fromParts(h, m, p) });
  return (
    <View style={s.wrap}>
      <Text style={ui.label}>{copy.schedule.dayLabel}</Text>
      <View style={s.row}>
        {WEEKDAYS.map((d, i) => (
          <Chip key={d.name} label={d.name} text={d.short} selected={value.weekday === i}
            onPress={() => onChange({ ...value, weekday: i })} />
        ))}
      </View>
      <Text style={ui.label}>{copy.schedule.hourLabel}</Text>
      <View style={s.row}>
        {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
          <Chip key={h} label={copy.schedule.hour(h)} text={String(h)} selected={hour12 === h}
            onPress={() => setTime(h, minute, pm)} />
        ))}
      </View>
      <Text style={ui.label}>{copy.schedule.minuteLabel}</Text>
      <View style={s.row}>
        {MINUTES.map((m) => (
          <Chip key={m} label={copy.schedule.minute(m)} text={`:${String(m).padStart(2, '0')}`} selected={minute === m}
            onPress={() => setTime(hour12, m, pm)} />
        ))}
        <Chip label={copy.schedule.am} text={copy.schedule.am} selected={!pm} onPress={() => setTime(hour12, minute, false)} />
        <Chip label={copy.schedule.pm} text={copy.schedule.pm} selected={pm} onPress={() => setTime(hour12, minute, true)} />
      </View>
      <Text style={s.summary}>{`${WEEKDAYS[value.weekday]?.name ?? ''}`}</Text>
      <Text style={s.summary}>{formatTime12(value.time)}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 15 },
  chipTextOn: { color: '#FFFFFF', fontWeight: '600' },
  summary: { fontSize: 18, fontWeight: '600', color: colors.text },
});
