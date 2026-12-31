import { copy } from '../../copy';
import { Button } from '../../ui/Button';
import { Face } from '../../ui/Face';
import { NightMoment } from '../../ui/NightMoment';
import { HalfRing } from '../../ui/WeekRing';

const t = copy.habitNew;

/** Your half is there. With a partner the other half is theirs to seal; alone you begin at once. */
export function Sealed({ partner, tomorrow, back, onBack, onMore }: { partner: string | null; tomorrow: boolean; back: string; onBack: () => void; onMore: () => void }) {
  return (
    <NightMoment title={t.sealed} heading={t.half} line={partner ? t.other(partner) : t.alone(tomorrow)}
      art={<HalfRing you partner={false}><Face who="you" mood="big" size={136} /></HalfRing>}
      actions={
        <>
          <Button kind="onNight" label={back} onPress={onBack} />
          <Button kind="dark" label={partner ? copy.habitDone.details : copy.inviteAction} onPress={onMore} />
        </>
      } />
  );
}
