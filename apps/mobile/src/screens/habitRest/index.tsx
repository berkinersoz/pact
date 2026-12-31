import { useRouter } from 'expo-router';
import { useState } from 'react';
import { confirm } from '../../confirm';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { termsOf } from '../../habitOffers';
import { habitName, partnerName, placesLeft } from '../../habitView';
import { useApiMutation } from '../../queries';
import { Button } from '../../ui/Button';
import { LinkButton } from '../../ui/LinkButton';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import type { HabitVersion } from '../../useHabitAnswer';
import { useHabitWorld } from '../../useHabitWorld';

const t = copy.habitRest;

/** Your habit found no second half within a week. It can be asked for again, changed, or let go. */
export function HabitRest({ id }: { id: string }) {
  const router = useRouter();
  const { world, failed, retry } = useHabitWorld();
  const ask = useApiMutation<unknown, HabitVersion & { habitId: string; seenOfferId: null }>('sendHabitOffer');
  const end = useApiMutation<unknown, { habitId: string }>('endHabit');
  const [over, setOver] = useState(false);
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;
  const close = () => router.back();
  const habit = world.habits.find((h) => h.id === id && h.status === 'resting');
  if (!habit) {
    return (
      <Sheet title={over ? '' : copy.habitAnswer.gone} closeLabel={copy.nav.close} onClose={close}>
        {!over && <Text variant="body" tone="muted">{copy.habitAnswer.goneLine}</Text>}
      </Sheet>
    );
  }
  const name = habitName(habit);
  const partner = partnerName(world);
  const last = world.habitOffers.find((o) => o.habit_id === id && o.from_user === world.userId);
  const terms = termsOf(last ?? habit);
  const gone = world.favours.find((f) => f.id === terms.favourId)?.removed_by !== null;
  const full = placesLeft(world) <= 0;
  const busy = ask.isPending || end.isPending;
  const failure = ask.error ?? end.error;
  const done = { onSuccess: close, onError: () => setOver(false) };
  const again = () => { setOver(true); ask.mutate({ habitId: id, seenOfferId: null, target: terms.target, cue: terms.cue, favour: { id: terms.favourId } }, done); };
  const letGo = () => confirm({
    title: t.askLetGo(name), line: t.letGoLine, action: t.letGo, onConfirm: () => { setOver(true); end.mutate({ habitId: id }, done); },
  });
  return (
    <Sheet title={t.title(name)} closeLabel={copy.nav.close} onClose={close}
      footer={
        <>
          <Button kind="primary" label={t.again(partner)} loading={ask.isPending} disabled={full || gone || busy} onPress={again} />
          <Button kind="light" label={t.change} disabled={full || busy} onPress={() => router.replace(`/habit/edit?id=${id}` as never)} />
          <LinkButton label={t.letGo} disabled={busy} onPress={letGo} />
        </>
      }>
      <Text variant="body" tone="muted">{t.line}</Text>
      {full ? <Problem message={copy.today.full} /> : gone && <Problem message={copy.errors.favour_not_active} />}
      {failure && <Problem message={errorMessage(failure)} />}
    </Sheet>
  );
}
