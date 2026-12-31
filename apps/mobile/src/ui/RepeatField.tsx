import { StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { NumberRow } from './Stepper';
import { Text } from './Text';
import { spacing } from './theme';

const t = copy.habit;

/** How many days a week, from 1 to 7. */
export function RepeatField({ value, onChange, detail }: { value: number; onChange: (n: number) => void; detail?: string }) {
  return (
    <View style={styles.all}>
      <View style={styles.top}>
        <Text variant="bodyStrong">{t.repeat}</Text>
        <Text variant="small" accessibilityLiveRegion="polite">{t.anyDays(value)}</Text>
      </View>
      <NumberRow label={t.repeat} value={value} min={1} max={7} say={t.timesAWeek} onChange={onChange} />
      {detail !== undefined && <Text variant="small" tone="muted">{detail}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: spacing.md },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.sm },
});
