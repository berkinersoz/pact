import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { NightMoment } from '../../ui/NightMoment';
import { spacing } from '../../ui/theme';
import { HalfRing } from '../../ui/WeekRing';

const t = copy.dreamAnswer;

/** The Dream begins. */
export function Agreed() {
  const router = useRouter();
  const toDream = () => router.dismissTo('/(tabs)/dream' as never);
  return (
    <NightMoment title={t.agreedTitle} heading={t.agreed} line={t.agreedLine}
      art={
        <HalfRing you partner size={260}>
          <View style={styles.faces}>
            <Face who="you" size={100} mood="big" />
            <View style={styles.partner}><Face who="partner" size={100} /></View>
          </View>
        </HalfRing>
      }
      actions={
        <>
          <Button label={t.pickHabits} kind="onNight" onPress={() => { toDream(); router.push('/dream/counting' as never); }} />
          <Button label={t.later} kind="dark" onPress={toDream} />
        </>
      } />
  );
}

const styles = StyleSheet.create({ faces: { flexDirection: 'row' }, partner: { marginLeft: -spacing.xl } });
