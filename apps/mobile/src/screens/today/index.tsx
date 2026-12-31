import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '../../copy';
import { partnerName, dayAt, lastOpenWeek, placesLeft, weekStrip } from '../../habitView';
import { weekEnd } from '@pact/core';
import { Icon } from '../../ui/Icon';
import { LoadFailed } from '../../ui/LoadFailed';
import { Offline } from '../../ui/Offline';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { screenMargin, sizes, spacing, useTheme } from '../../ui/theme';
import { Toast } from '../../ui/Toast';
import { useCheckIn } from '../../useCheckIn';
import { useHabitWorld } from '../../useHabitWorld';
import { DateStrip } from './DateStrip';
import { DreamLine } from './DreamLine';
import { Habits } from './Habits';
import { Header } from './Header';
import { Requests } from './Requests';
import { Skeleton } from './Skeleton';

const t = copy.today;

/** Your week at a glance: hold a habit when it's done. */
export function Today() {
  const router = useRouter();
  const p = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { world, failed, stale, retry } = useHabitWorld();
  const checkIn = useCheckIn();
  const [said, setSaid] = useState<string | null>(null);
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Skeleton />;

  const openDay = (date: string) => router.push(`/day/${date}` as never);
  const addHabit = () => { if (placesLeft(world) > 0) router.push('/habit/new' as never); else setSaid(t.full); };
  const last = lastOpenWeek(world, new Date());
  const problem = checkIn.failed;
  const until = last && t.lastWeek(dayAt(last.finalize_at, world.couple.timezone));
  return (
    <View style={styles.all}>
      <Screen tab>
        <Header partner={world.partner && partnerName(world)} onUs={() => router.navigate('/(tabs)/us' as never)} onNew={addHabit} />
        <DateStrip days={weekStrip(world)} onOpen={openDay} />
        {stale && <Offline message={t.offline} />}
        {last && until && (
          <Pressable accessibilityRole="button" accessibilityLabel={until} onPress={() => openDay(weekEnd(last.week_start))}
            style={({ pressed }) => [styles.last, pressed && styles.pressed]}>
            <Text variant="small" tone="muted" style={styles.words}>{until}</Text>
            <Icon name="next" size={16} color={p.muted} />
          </Pressable>
        )}
        <Requests world={world} />
        <Habits world={world} checkIn={checkIn} onNew={addHabit} onProblem={setSaid} />
        <DreamLine world={world} />
      </Screen>
      {(problem || said !== null) && (
        <View style={[styles.toast, { bottom: bottom + sizes.tabBarClearance - spacing.md }]} pointerEvents="box-none">
          {problem ? <Toast key={problem.message} message={problem.message} onPress={problem.retry ?? undefined} onHide={checkIn.dismiss} />
            : <Toast message={said!} onHide={() => setSaid(null)} />}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  last: { minHeight: sizes.tap, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginVertical: -spacing.sm },
  words: { flex: 1 },
  pressed: { opacity: 0.6 },
  toast: { position: 'absolute', left: screenMargin, right: screenMargin },
});
