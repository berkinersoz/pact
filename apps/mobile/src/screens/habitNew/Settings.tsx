import { copy } from '../../copy';
import { inSentence, type Blank, type Draft } from '../../habitDraft';
import { promiseParts } from '../../habitSentence';
import { Button } from '../../ui/Button';
import { ReminderField } from '../../ui/ReminderField';
import { RepeatField } from '../../ui/RepeatField';
import { Group, Row } from '../../ui/Row';
import { Screen } from '../../ui/Screen';
import { Sentence } from '../../ui/Sentence';
import { Switch } from '../../ui/Switch';

const t = copy.habitNew;

type SettingsProps = {
  draft: Draft; partner: string | null; dream: string | null; usual: string;
  onChange: (draft: Draft) => void; onGo: (blank: Blank) => void; onBack: () => void; onNext: () => void; onClose: () => void;
};

export function Settings({ draft, partner, dream, usual, onChange, onGo, onBack, onNext, onClose }: SettingsProps) {
  const counts = dream && copy.habit.countsToward(dream);
  return (
    <Screen title={t.settings} onBack={onBack} onClose={onClose} footer={<Button kind="primary" label={t.create} onPress={onNext} />}>
      <Sentence parts={promiseParts(draft)} size="heading" onPart={(id) => onGo(id as Blank)} />
      <RepeatField value={draft.target} onChange={(target) => onChange({ ...draft, target })} />
      <ReminderField value={draft.reminder} usual={usual} onChange={(reminder) => onChange({ ...draft, reminder })} />
      {(counts || partner) && (
        <Group>
          {counts && (
            <Row label={counts} detail={partner ? copy.habit.partOfStep(partner) : undefined}
              end={<Switch label={counts} value={draft.counts} onChange={(on) => onChange({ ...draft, counts: on })} />} />
          )}
          {partner && (
            <Row label={copy.habit.ifSlips} detail={copy.habit.gets(partner, inSentence(draft.favour))}
              end={<Button kind="pill" label={copy.habit.change} a11yLabel={copy.habit.changeFavour} onPress={() => onGo('favour')} />} />
          )}
        </Group>
      )}
    </Screen>
  );
}
