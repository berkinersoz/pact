import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { confirm } from '../../confirm';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { readCollapsed, writeCollapsed } from '../../habitList';
import { myHabits, partnerName } from '../../habitView';
import { useApiMutation } from '../../queries';
import { Button } from '../../ui/Button';
import { sealSize, sealsFit } from '../../ui/carousel';
import { HabitCarousel, type HabitView } from '../../ui/HabitCarousel';
import { HabitRow } from '../../ui/HabitRow';
import { Icon } from '../../ui/Icon';
import { Seal, unread } from '../../ui/Seal';
import { SEAL_BOX, SEAL_PATH } from '../../ui/seal';
import { Text } from '../../ui/Text';
import { screenMargin, sizes, spacing, useTheme } from '../../ui/theme';
import type { useCheckIn } from '../../useCheckIn';
import type { HabitWorld } from '../../useHabitWorld';

const t = copy.today;
type HabitsProps = { world: HabitWorld; checkIn: ReturnType<typeof useCheckIn>; onNew: () => void; onProblem: (message: string) => void };

/** Your habits as seals to hold, or as a list with one tap each. */
export function Habits({ world, checkIn, onNew, onProblem }: HabitsProps) {
  const router = useRouter();
  const fits = sealsFit(useWindowDimensions());
  const [index, setIndex] = useState(0);
  const [collapsed, setCollapsed] = useState<boolean | null>(null);
  const { userId, today } = world;
  useEffect(() => {
    let gone = false;
    readCollapsed(userId).catch(() => false).then((on) => { if (!gone) setCollapsed(on); });
    return () => { gone = true; };
  }, [userId]);
  const end = useApiMutation<unknown, { habitId: string }>('endHabit');

  const habits = myHabits(world);
  if (habits.length === 0) return <><Text variant="heading" accessibilityRole="header">{t.habits}</Text><First onPress={onNew} /></>;

  const find = (id: string): HabitView => habits.find((h) => h.id === id)!;
  const to = (path: string) => router.push(path as never);
  const actions = {
    onUndo: (id: string) => checkIn.undo(find(id), today),
    onPhoto: (id: string) => to(`/habit/photo?id=${id}&date=${today}`),
    onOpen: (id: string) => to({ idea: `/habit/answer?id=${id}`, resting: `/habit/rest?id=${id}` }[find(id).state as string] ?? `/habit/${id}`),
    onTakeBack: (id: string) => {
      const h = find(id);
      if (h.state === 'resting') return to(`/habit/rest?id=${id}`);
      confirm({
        title: t.takeBack(h.name), line: t.takeBackLine(partnerName(world)), action: copy.habit.takeBack,
        onConfirm: () => { if (!end.isPending) end.mutate({ habitId: id }, { onError: (e) => onProblem(errorMessage(e)) }); },
      });
    },
  };
  const list = !fits || collapsed;
  const flip = () => { setCollapsed(!collapsed); void writeCollapsed(userId, !collapsed).catch(() => {}); };
  return (
    <>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header" style={styles.title}>{t.habits}</Text>
        {fits && collapsed !== null && <Button kind="pill" on="surface" icon={collapsed ? 'expand' : 'collapse'} label={collapsed ? t.expand : t.collapse} onPress={flip} />}
      </View>
      {list ? (
        <View style={styles.list}>
          {habits.map((h) => <HabitRow key={h.id} habit={h} {...actions} onDone={() => checkIn.done(h, today)} />)}
        </View>
      ) : collapsed !== null && (
        <View style={styles.wide}>
          <HabitCarousel habits={habits} index={index} onIndex={setIndex} {...actions}
            onDone={(id, from) => {
              checkIn.done(find(id), today);
              to(`/habit/done?id=${id}&date=${today}&x=${Math.round(from.x)}&y=${Math.round(from.y)}&size=${from.size}`);
            }} />
        </View>
      )}
    </>
  );
}

/** An empty seal that asks for the first sentence. */
function First({ onPress }: { onPress: () => void }) {
  const p = useTheme();
  const size = sealSize(useWindowDimensions().width);
  const large = useWindowDimensions().fontScale > 1.2;
  const words = (
    <>
      <View style={[styles.plus, { backgroundColor: p.you }]}><Icon name="plus" color={p.onFill} /></View>
      <Text variant="display" style={styles.middle}>{t.first}</Text>
      <Text variant="body" tone="muted" style={styles.middle}>{t.firstLine}</Text>
    </>
  );
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t.first} accessibilityHint={t.firstLine} onPress={onPress}
      style={({ pressed }) => [styles.first, pressed && styles.pressed]}>
      {large ? <View style={styles.words}>{words}</View> : (
        <Seal size={size} fill="white">
          <Svg style={styles.outline} width={size} height={size} viewBox={`0 0 ${SEAL_BOX} ${SEAL_BOX}`} {...unread}>
            <Path d={SEAL_PATH} fill="none" stroke={p.muted} strokeWidth={0.8} strokeDasharray="3 3" />
          </Svg>
          <View style={styles.words}>{words}</View>
        </Seal>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { minHeight: sizes.tap, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  title: { flexShrink: 1 },
  list: { gap: spacing.md },
  wide: { marginHorizontal: -screenMargin },
  first: { alignSelf: 'center' },
  pressed: { opacity: 0.7 },
  outline: { position: 'absolute' },
  plus: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xxxl },
  middle: { textAlign: 'center' },
});
