import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { useApiMutation, useCouple, useDreams } from '../../queries';
import { Button } from '../../ui/Button';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';

const t = copy.settings;

/** Asks once more before ending what the two of you share. */
export function Leave() {
  const router = useRouter();
  const couple = useCouple().data;
  const dream = useDreams().data?.dreams.find((d) => d.status === 'active');
  const leave = useApiMutation<unknown, Record<string, never>>('leaveCouple');
  const partner = couple?.partner;
  // Your partner left first: there is nothing to leave any more.
  const over = !!couple && !partner && !leave.isPending && !leave.isSuccess;
  useEffect(() => { if (over) router.back(); }, [over, router]);
  if (!partner) return <Loading />;
  return (
    <Sheet title={t.leaveAsk(partner.display_name)} closeLabel={copy.nav.close} onClose={() => router.back()}
      footer={
        <>
          <Button label={t.stay} kind="primary" disabled={leave.isPending} onPress={() => router.back()} />
          <Button label={t.leaveNow} kind="danger" loading={leave.isPending} disabled={leave.isSuccess} onPress={() => leave.mutate({})} />
        </>
      }>
      <Text variant="body" tone="muted">{`${dream ? `${t.dreamStops(dream.name)} ` : ''}${t.leaveLine}`}</Text>
      {leave.error && <Problem message={errorMessage(leave.error)} />}
    </Sheet>
  );
}
