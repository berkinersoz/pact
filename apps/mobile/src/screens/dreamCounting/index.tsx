import { useRouter } from 'expo-router';
import { copy } from '../../copy';
import { CountingHabits } from '../../ui/CountingHabits';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { canCount, useCountingToggle } from '../../useCountingToggle';
import { useDreamWorld } from '../../useDreamWorld';

/** Which of your habits bring the steps, once a Dream is on its way. */
export function DreamCounting() {
  const router = useRouter();
  const { world, failed, retry } = useDreamWorld();
  const counting = useCountingToggle();
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const mine = world.habits.filter((h) => h.user_id === world.userId && canCount(h));
  return (
    <Sheet title={copy.dream.countingTitle} closeLabel={copy.nav.close} onClose={() => router.back()}>
      {mine.length === 0 ? <Text variant="body">{copy.dreamNew.noHabits}</Text> : (
        <>
          <CountingHabits habits={mine} busy={counting.busy} onToggle={counting.toggle} />
          <Text variant="small" tone="muted">{copy.dream.countingWhen}</Text>
        </>
      )}
      {counting.problem && <Problem message={counting.problem} />}
      <Text variant="small" tone="muted">{copy.dreamNew.theyPick(world.partner?.display_name ?? copy.partnerStart)}</Text>
    </Sheet>
  );
}
