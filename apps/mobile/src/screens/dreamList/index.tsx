import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { sayLongDay } from '../../dates';
import { takenSteps } from '../../dreamView';
import type { DreamRow } from '../../types';
import { Button } from '../../ui/Button';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Group, Row } from '../../ui/Row';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { spacing } from '../../ui/theme';
import { useDreamWorld } from '../../useDreamWorld';

const t = copy.dream;

/** All your Dreams: the one you are walking to, the saved ones and those you reached. */
export function DreamList() {
  const router = useRouter();
  const { world, failed, retry } = useDreamWorld();
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const of = (...statuses: DreamRow['status'][]) => world.dreams.filter((d) => statuses.includes(d.status));
  const part = (title: string, dreams: DreamRow[], detail: (d: DreamRow) => string, onPress?: (d: DreamRow) => void) => dreams.length > 0 && (
    <View style={styles.part}>
      <Text variant="smallStrong" accessibilityRole="header">{title}</Text>
      <Group>
        {dreams.map((d) => <Row key={d.id} label={d.name} detail={detail(d)} onPress={onPress && (() => onPress(d))} />)}
      </Group>
    </View>
  );
  return (
    <Sheet title={t.all} closeLabel={copy.nav.close} onClose={() => router.back()}
      footer={<Button label={t.saveNext} kind="primary" onPress={() => router.replace('/dream/new' as never)} />}>
      {part(t.onTheWay, of('active'), (d) => t.progressShort(takenSteps(world.weeks, d.id), d.steps), () => router.back())}
      {part(t.waitingPart, of('waiting'), (d) => t.steps(d.steps))}
      {part(t.savedPart, of('saved'), (d) => t.steps(d.steps), (d) => router.replace(`/dream/edit?id=${d.id}` as never))}
      {part(t.reached, of('arrived'), (d) => t.reachedOn(d.steps, d.arrived_on && sayLongDay(d.arrived_on, world.today)))}
    </Sheet>
  );
}

const styles = StyleSheet.create({ part: { gap: spacing.sm } });
