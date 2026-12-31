import { DREAM_NAME_MAX } from '@pact/core';
import { copy } from '../../copy';
import { PicturePicker } from '../../ui/PicturePicker';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import type { usePhotoChoice } from '../../usePhotoChoice';
import { withPostcard, type Draft } from './draft';

const t = copy.dreamNew;
type NameProps = { draft: Draft; onChange: (draft: Draft) => void; photo: ReturnType<typeof usePhotoChoice>; onPhoto: () => void };

export function Name({ draft, onChange, photo, onPhoto }: NameProps) {
  return (
    <>
      <Text variant="display" accessibilityRole="header">{t.nameQuestion}</Text>
      <TextField label={t.nameLabel} value={draft.name} onChange={(name) => onChange({ ...draft, name })} placeholder={t.namePlaceholder}
        size="heading" maxLength={DREAM_NAME_MAX} input={{ returnKeyType: 'done' }} />
      <PicturePicker picture={draft.picture} photo={photo} onPhoto={onPhoto} onPostcard={(c) => onChange(withPostcard(draft, c))} />
    </>
  );
}
