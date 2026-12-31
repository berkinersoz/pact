import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { habitName } from '../../habitView';
import type { Progress } from '../../dreamView';
import { Face } from '../../ui/Face';
import { unread } from '../../ui/Seal';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { useRoomy } from '../../ui/useRoomy';

const t = copy.dream;

/** The habits that bring the next step, yours beside your partner's. */
export function ToTakeStep({ you, partner, name }: { you: Progress[]; partner: Progress[]; name: string }) {
  const roomy = useRoomy();
  return (
    <View testID="panels" style={[styles.panels, { flexDirection: roomy ? 'row' : 'column' }]}>
      <Panel who="you" name={t.you} habits={you} none={t.pickOne} wide={!roomy} />
      <Panel who="partner" name={name} habits={partner} none={t.picking} wide={!roomy} />
    </View>
  );
}

function Panel({ who, name, habits, none, wide }: { who: 'you' | 'partner'; name: string; habits: Progress[]; none: string; wide: boolean }) {
  const p = useTheme();
  return (
    <View style={[styles.panel, !wide && styles.half, { backgroundColor: who === 'you' ? p.youSoft : p.partnerSoft }]}>
      <View style={styles.head}>
        <Face who={who} size={30} />
        <Text variant="item" accessibilityRole="header" style={styles.grow}>{name}</Text>
      </View>
      {habits.length === 0 && <Text variant="small">{none}</Text>}
      {habits.map((h) => (
        <View key={h.habitId} accessible accessibilityLabel={`${habitName({ what: h.name })}, ${t.of(h.count, h.target)}`} style={styles.habit}>
          <View style={styles.line}>
            <Text variant="small" style={styles.grow}>{habitName({ what: h.name })}</Text>
            <Text variant="smallStrong">{t.of(h.count, h.target)}</Text>
          </View>
          <View style={[styles.bar, { backgroundColor: p.surface }]} {...unread}>
            <View style={[styles.bar, { backgroundColor: p.ink, width: `${Math.max(5, (h.count / h.target) * 100)}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panels: { gap: spacing.sm },
  panel: { borderRadius: radius.card, ...curve, padding: spacing.lg, gap: spacing.md },
  half: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  grow: { flex: 1 },
  habit: { gap: spacing.xs },
  line: { flexDirection: 'row', gap: spacing.sm },
  bar: { height: 8, borderRadius: 4 },
});
