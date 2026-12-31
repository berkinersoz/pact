import { useRouter } from 'expo-router';
import { copy } from '../../copy';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { NightMoment } from '../../ui/NightMoment';
import { HalfRing } from '../../ui/WeekRing';

const t = copy.dreamAnswer;

/** Your version is with your partner. */
export function Sent({ partner }: { partner: string }) {
  const router = useRouter();
  return (
    <NightMoment title={t.sentTitle(partner)} heading={t.sent(partner)} line={t.sentLine(partner)}
      art={<HalfRing you partner={false} size={260}><Face who="partner" size={100} mood="wink" /></HalfRing>}
      actions={<Button label={copy.dreamEdit.back} kind="onNight" onPress={() => router.dismissTo('/(tabs)/dream' as never)} />} />
  );
}
