import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';

const t = copy.dream.how;

export function HowItWorks({ partner, weekday }: { partner: string; weekday: number }) {
  const p = useTheme();
  const rules = [[t.step, t.stepLine(copy.schedule.weekdays[weekday]!.name)], [t.slow, t.slowLine], [t.both, t.bothLine(partner)]];
  return (
    <View style={styles.all}>
      <Text variant="heading" accessibilityRole="header">{t.title}</Text>
      <View style={[styles.card, { backgroundColor: p.surface }]}>
        {rules.map(([title, line]) => (
          <View key={title}>
            <Text variant="bodyStrong">{title}</Text>
            <Text variant="small" tone="muted">{line}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: spacing.md },
  card: { borderRadius: radius.card, ...curve, padding: spacing.lg, gap: spacing.lg },
});
