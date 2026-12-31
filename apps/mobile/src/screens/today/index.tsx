import { useRouter } from 'expo-router';
import { copy } from '../../copy';
import { dreamStage, type DreamStage } from '../../dreamView';
import { usePicture } from '../../picture';
import { Button } from '../../ui/Button';
import { DreamCard } from '../../ui/DreamCard';
import { InviteCard } from '../../ui/InviteCard';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Offline } from '../../ui/Offline';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { useDreamWorld } from '../../useDreamWorld';

const t = copy.today;

/** Holds the Dream's place until the habits arrive (design.md, D3). */
export function Today() {
  const router = useRouter();
  const { world, failed, stale, retry } = useDreamWorld();
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const stage = dreamStage(world, world.userId);
  return (
    <Screen tab>
      <Text variant="display" accessibilityRole="header">{t.title}</Text>
      {stale && <Offline message={copy.offline} />}
      {!world.partner ? <InviteCard onPress={() => router.push('/onboarding/invite' as never)} />
        : stage.kind === 'none' ? <Button label={copy.dream.choose} kind="primary" onPress={() => router.push('/dream/new' as never)} />
          : <Card stage={stage} partner={world.partner.display_name} />}
      <Text variant="body" tone="muted">{t.soon}</Text>
    </Screen>
  );
}

function Card({ stage, partner }: { stage: Exclude<DreamStage, { kind: 'none' }>; partner: string }) {
  const router = useRouter();
  const d = copy.dream;
  const row = stage.kind === 'active' || stage.kind === 'saved' ? stage.dream : stage.offer;
  const taken = stage.kind === 'active' ? stage.taken : 0;
  const line = {
    active: d.progressShort(taken, row.steps), saved: d.saved, waiting: d.waiting(partner), asked: d.asks(partner), reply: d.idea(partner),
  }[stage.kind];
  return (
    <DreamCard label={`${row.name}, ${line}`} steps={row.steps} taken={taken} picture={usePicture(row)}
      line={<><Text variant="item" tone="onDark">{row.name}</Text><Text variant="small" tone="onDark">{line}</Text></>}
      onPress={() => router.navigate('/(tabs)/dream' as never)} />
  );
}
