import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '../../copy';
import { dreamStage } from '../../dreamView';
import { Empty } from '../../ui/Empty';
import { Face } from '../../ui/Face';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Offline } from '../../ui/Offline';
import { Screen } from '../../ui/Screen';
import { Button } from '../../ui/Button';
import { screenMargin, spacing } from '../../ui/theme';
import { useDreamWorld, type DreamWorld } from '../../useDreamWorld';
import { OnTheWay } from './OnTheWay';
import { NotYet } from './NotYet';

const t = copy.dream;

/** Where the two of you are going, how far you are, and what the next step takes. */
export function DreamTab() {
  const { world, failed, stale, retry } = useDreamWorld();
  const { top } = useSafeAreaInsets();
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const stage = dreamStage(world, world.userId);
  const offline = stale && <View style={[styles.offline, stage.kind !== 'none' && { paddingTop: top + spacing.sm }]}><Offline message={copy.offline} /></View>;
  if (stage.kind === 'none') return <Screen tab>{offline}<Nothing world={world} /></Screen>;
  return (
    <Screen tab bleed>
      {offline}
      {stage.kind === 'active' ? <OnTheWay world={world} stage={stage} /> : <NotYet world={world} stage={stage} />}
    </Screen>
  );
}

function Nothing({ world }: { world: DreamWorld }) {
  const router = useRouter();
  const faces = (
    <View style={styles.faces}>
      <Face who="you" size={100} />
      {world.partner && <View style={styles.partner}><Face who="partner" size={100} /></View>}
    </View>
  );
  const start = () => router.push('/dream/new' as never);
  return (
    <View style={styles.empty}>
      {world.partner
        ? <Empty title={t.emptyTitle} line={t.emptyLine} action={t.choose} onAction={start} art={faces} />
        : <>
            <Empty title={t.aloneTitle} line={t.aloneLine} action={t.getReady} onAction={start} art={faces} />
            <Button label={copy.inviteAction} kind="light" onPress={() => router.push('/onboarding/invite' as never)} />
          </>}
    </View>
  );
}

const styles = StyleSheet.create({
  offline: { paddingHorizontal: screenMargin },
  empty: { flex: 1, justifyContent: 'center', gap: spacing.sm },
  faces: { flexDirection: 'row' },
  partner: { marginLeft: -spacing.xxl },
});
