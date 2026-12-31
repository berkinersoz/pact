import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { unshown } from '../../habitView';
import { markPairedSeen } from '../../pairedSeen';
import { queryKeys, useCouple, useHabitOffers, useHabits, useMe } from '../../queries';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { NightMoment } from '../../ui/NightMoment';
import { spacing } from '../../ui/theme';
import { HalfRing } from '../../ui/WeekRing';

const t = copy.paired;

/** Both halves closed. Shown once on each phone, then on to the Dream or to Today. */
export function Paired() {
  const router = useRouter();
  const client = useQueryClient();
  const couple = useCouple().data;
  const name = couple?.partner?.display_name ?? copy.partner;
  const habits = useHabits().data, habitOffers = useHabitOffers().data, userId = useMe().data?.userId;
  // Habits begun alone come before the Dream.
  const show = !!habits && !!habitOffers && !!userId && unshown({ habits, habitOffers, userId }).length > 0;
  const leave = async (next: '/dream/new' | '/habit/show' | null) => {
    if (couple) {
      const id = couple.couple.id;
      // If the phone can't keep it, the worst is seeing this once more.
      await markPairedSeen(id).catch(() => {});
      client.setQueryData([...queryKeys.pairedSeen, id], true);
    }
    router.dismissTo((next === '/dream/new' ? '/(tabs)/dream' : '/(tabs)/today') as never);
    if (next) router.push(next as never);
  };
  return (
    <NightMoment title={t.title} heading={t.heading(name)} line={show ? t.habitsLine : t.line}
      art={
        <HalfRing you partner size={260}>
          <View style={styles.faces}>
            <Face who="you" size={100} />
            <View style={styles.partner}><Face who="partner" size={100} /></View>
          </View>
        </HalfRing>
      }
      actions={
        <>
          <Button label={show ? copy.habitShow.heading(name) : t.dream} kind="onNight" onPress={() => void leave(show ? '/habit/show' : '/dream/new')} />
          <Button label={t.later} kind="dark" onPress={() => void leave(null)} />
        </>
      } />
  );
}

const styles = StyleSheet.create({ faces: { flexDirection: 'row' }, partner: { marginLeft: -spacing.xl } });
