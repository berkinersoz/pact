import { useRouter } from 'expo-router';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { habitName } from '../../habitView';
import { useApiMutation, useHabitHistory } from '../../queries';
import { Button } from '../../ui/Button';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { useHabitWorld } from '../../useHabitWorld';

const t = copy.habitEnd;

/** Ends a habit. One that never started just goes. */
export function HabitEnd({ id }: { id: string }) {
  const router = useRouter();
  const { world, failed, retry } = useHabitWorld();
  const total = useHabitHistory(id, world?.today ?? '').data?.total ?? 0;
  const end = useApiMutation<unknown, { habitId: string }>('endHabit');
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const close = () => router.back();
  const habit = world.habits.find((h) => h.id === id && h.user_id === world.userId && h.status !== 'ended');
  const done = end.isPending || end.isSuccess;
  if (!habit) {
    return (
      <Sheet title={done ? '' : copy.habitDetail.gone} closeLabel={copy.nav.close} onClose={close}>
        {!done && <Text variant="body" tone="muted">{copy.habitDetail.goneLine}</Text>}
      </Sheet>
    );
  }
  const line = habit.status === 'active' ? [t.settles, total > 0 && t.stay(total)].filter(Boolean).join(' ') : copy.habitRest.letGoLine;
  return (
    <Sheet title={t.ask(habitName(habit))} closeLabel={copy.nav.close} onClose={close}
      footer={
        <>
          <Button kind="primary" label={copy.keep} disabled={end.isPending} onPress={close} />
          <Button kind="danger" label={copy.habitEdit.end} loading={end.isPending}
            onPress={() => end.mutate({ habitId: id }, { onSuccess: () => router.dismissTo('/(tabs)/today' as never) })} />
        </>
      }>
      <Text variant="body" tone="muted">{line}</Text>
      {end.error && <Problem message={errorMessage(end.error)} />}
    </Sheet>
  );
}
