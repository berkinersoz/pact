import { useRouter } from 'expo-router';
import { copy } from '../../copy';
import { Empty } from '../../ui/Empty';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';

const t = copy.dreamEdit;

/** The question on this screen has been answered somewhere else in the meantime. */
export function Gone({ notice }: { notice?: string }) {
  const router = useRouter();
  const back = () => router.dismissTo('/(tabs)/dream' as never);
  return (
    <Screen onClose={back}>
      {notice !== undefined && <Problem message={notice} />}
      <Empty title={t.gone} line={t.goneLine} action={t.back} onAction={back} />
    </Screen>
  );
}
