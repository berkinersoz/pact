import { DREAM_NAME_MAX, STEPS_MAX, STEPS_MIN } from '@pact/core';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { versionOf, type Version } from '../../dreamOffers';
import { samePicture, usePicture, type ChosenPhoto, type ChosenPicture } from '../../picture';
import type { DreamOfferRow, DreamRow } from '../../types';
import { Button } from '../../ui/Button';
import { DreamCard } from '../../ui/DreamCard';
import { PhotoProblem, PicturePicker } from '../../ui/PicturePicker';
import { PlacePhoto } from '../../ui/PlacePhoto';
import { Screen } from '../../ui/Screen';
import { Stepper } from '../../ui/Stepper';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { usePhotoChoice } from '../../usePhotoChoice';

const t = copy.dreamEdit;

/** What is being changed. `picture` stays null until another one is chosen. */
export type Draft = { name: string; steps: number; picture: ChosenPicture | null };
export const draftOf = (row: { name: string; steps: number }): Draft => ({ name: row.name, steps: row.steps, picture: null });

export type Changes = { name: boolean; picture: boolean; look: boolean; steps: boolean };
export function changesOf(draft: Draft, row: DreamRow | DreamOfferRow): Changes {
  const old = versionOf(row);
  const { picture } = draft;
  const same = !picture || (picture.kind === 'postcard' ? samePicture(picture, old.picture)
    : picture.path !== undefined && samePicture({ kind: 'photo', path: picture.path, x: picture.x, y: picture.y, zoom: picture.zoom }, old.picture));
  const name = draft.name.trim() !== old.name;
  return { name, picture: !same, look: name || !same, steps: draft.steps !== old.steps };
}

/** The finished version: the photo stored, and everything untouched as it was. */
export async function finish(draft: Draft, row: DreamRow | DreamOfferRow, store: (p: ChosenPicture) => Promise<Version['picture']>): Promise<Version> {
  return { name: draft.name.trim(), steps: draft.steps, picture: draft.picture ? await store(draft.picture) : versionOf(row).picture };
}

type DreamFormProps = {
  title: string;
  row: DreamRow | DreamOfferRow;
  draft: Draft;
  onChange: (draft: Draft) => void;
  taken: number;
  /** Beside "How many steps": what it was, or who wrote it. */
  aside?: string;
  arrives: string;
  partner: string | null;
  onClose: () => void;
  footer: ReactNode;
  children?: ReactNode;
};

/** Name, picture and number of steps of a Dream that exists. Used to edit it and to suggest changes to it. */
export function DreamForm({ title, row, draft, onChange, taken, aside, arrives, partner, onClose, footer, children }: DreamFormProps) {
  const p = useTheme();
  const [choosing, setChoosing] = useState(false);
  const [placing, setPlacing] = useState<ChosenPhoto | null>(null);
  const photo = usePhotoChoice((uri) => setPlacing({ kind: 'photo', uri, x: 0.5, y: 0.5, zoom: 1 }));
  const stored = usePicture(row);
  const picture = draft.picture ?? stored;
  const choose = (next: ChosenPicture) => { onChange({ ...draft, picture: next }); setPlacing(null); setChoosing(false); };

  if (placing) {
    return (
      <Screen onBack={() => setPlacing(null)} footer={<Button label={copy.dreamNew.usePhoto} kind="primary" onPress={() => choose(placing)} />}>
        <PlacePhoto photo={placing} partner={partner} onChange={setPlacing} onAnother={() => void photo.choose()} />
        <PhotoProblem photo={photo} />
      </Screen>
    );
  }
  if (choosing) {
    const again = () => { if (picture.kind === 'photo' && picture.uri) setPlacing(picture); else void photo.choose(); };
    return (
      <Screen onBack={() => setChoosing(false)}>
        <Text variant="display" accessibilityRole="header">{t.pictureTitle}</Text>
        <PicturePicker picture={picture} photo={photo} onPhoto={again} onPostcard={(c) => choose({ kind: 'postcard', postcard: c.postcard })} />
      </Screen>
    );
  }
  return (
    <Screen title={title} onClose={onClose} footer={footer}>
      <DreamCard label={`${draft.name}, ${copy.dream.steps(draft.steps)}`} steps={draft.steps} taken={taken} picture={picture}
        line={<Button label={t.changePicture} kind="pill" on="surface" icon="camera" onPress={() => setChoosing(true)} />} />
      <TextField label={copy.dreamNew.nameLabel} value={draft.name} onChange={(name) => onChange({ ...draft, name })} size="heading" maxLength={DREAM_NAME_MAX}
        input={{ returnKeyType: 'done' }} />
      <View style={[styles.steps, { backgroundColor: p.surface }]}>
        <View style={styles.line}>
          <Text variant="smallStrong">{t.howMany}</Text>
          {aside !== undefined && <Text variant="small" tone="muted">{aside}</Text>}
        </View>
        <Stepper label={copy.dreamNew.stepsLabel} value={draft.steps} min={Math.max(STEPS_MIN, taken + 1)} max={STEPS_MAX} say={copy.dream.steps}
          less={copy.dreamNew.fewer} more={copy.dreamNew.more} onChange={(steps) => onChange({ ...draft, steps })} />
        <Text variant="small" tone="muted" accessibilityLiveRegion="polite" style={styles.middle}>{copy.dream.arrives(arrives)}</Text>
      </View>
      {children}
    </Screen>
  );
}

const styles = StyleSheet.create({
  steps: { borderRadius: radius.card, ...curve, padding: spacing.lg, gap: spacing.md },
  line: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  middle: { textAlign: 'center' },
});
