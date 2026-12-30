import { StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { perforation } from './art/scenery';
import { Seal } from './Seal';
import { Text } from './Text';
import { dark, shadow, spacing, useTheme } from './theme';

type StepReceiptProps = {
  step: number;
  dates: string;
  you: string;
  partner: { name: string; count: string };
  best?: string;
  tilt?: 'left' | 'right';
};

/** A slip for one step already taken: the week, what each of you kept, the best moment. */
export function StepReceipt({ step, dates, you, partner, best, tilt = 'left' }: StepReceiptProps) {
  const p = useTheme();
  const line = (who: string, count: string) => (
    <View style={styles.line}>
      <Text variant="small" style={styles.who}>{who}</Text>
      <Text variant="smallStrong">{count}</Text>
    </View>
  );
  return (
    <View style={[styles.slip, { backgroundColor: p.surface, boxShadow: shadow(p), transform: [{ rotate: tilt === 'left' ? '-1deg' : '1deg' }] }]}>
      <View style={styles.head}>
        <Seal size={44} fill="you"><Text variant="bodyStrong" tone="onFill" maxFontSizeMultiplier={1.2}>{step}</Text></Seal>
        <View style={styles.who}>
          <Text variant="item">{copy.dream.step(step)}</Text>
          <Text variant="small" tone="muted">{dates}</Text>
        </View>
      </View>
      <View style={[styles.counts, { borderColor: perforation(p === dark) }]}>
        {line(copy.dream.you, you)}
        {line(partner.name, partner.count)}
      </View>
      {best !== undefined && <Text variant="small" tone="muted">{copy.dream.best(best)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  slip: {
    width: 236, padding: spacing.lg, gap: 10,
    borderTopLeftRadius: 22, borderTopRightRadius: 22, borderBottomLeftRadius: 6, borderBottomRightRadius: 6,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  who: { flex: 1 },
  counts: { borderTopWidth: 2, borderStyle: 'dashed', paddingTop: 10, gap: 6 },
  line: { flexDirection: 'row', gap: spacing.sm },
});
