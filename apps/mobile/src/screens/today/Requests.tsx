import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { asks, habitName, partnerName, unshown } from '../../habitView';
import type { HabitWorld } from '../../useHabitWorld';
import { Face } from '../../ui/Face';
import { Icon } from '../../ui/Icon';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';

const t = copy.today;

/** What your partner wants an answer to: one card, the oldest first. Before that, your habits they haven't seen. */
export function Requests({ world }: { world: HabitWorld }) {
  const router = useRouter();
  const [first, ...more] = asks(world);
  const name = partnerName(world);
  if (world.partner && unshown(world).length > 0) {
    return <Card title={copy.habitShow.heading(name)} line={t.showLine} more={first && t.after(more.length + 1)} onPress={() => router.push('/habit/show' as never)} />;
  }
  if (!first) return null;
  return (
    <Card title={first.kind === 'seal' ? t.promise(name) : t.idea(name)} line={first.kind === 'seal' ? t.sealHalf : t.ideaFor(habitName(first.habit))}
      more={more.length > 0 ? t.after(more.length) : undefined} onPress={() => router.push(`/habit/answer?id=${first.habit.id}` as never)} />
  );
}

function Card({ title, line, more, onPress }: { title: string; line: string; more?: string; onPress: () => void }) {
  const p = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[title, line, more].filter(Boolean).join('. ')} onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: p.partnerSoft }, pressed && styles.pressed]}>
      <Face who="partner" size={42} />
      <View style={styles.words}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small">{line}</Text>
        {more !== undefined && <Text variant="small">{more}</Text>}
      </View>
      <Icon name="next" size={18} color={p.ink} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.card, ...curve, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  pressed: { opacity: 0.7 },
  words: { flex: 1 },
});
