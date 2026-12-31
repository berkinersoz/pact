import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import type { ChosenPicture } from '../picture';
import { postcards, type ReadyDream } from '../postcards';
import type { usePhotoChoice } from '../usePhotoChoice';
import { Postcard } from './Postcard';
import { Problem } from './Problem';
import { unread } from './Seal';
import { Text } from './Text';
import { curve, radius, spacing, useTheme } from './theme';
import { useRoomy } from './useRoomy';

const t = copy.dreamNew;
type PhotoChoice = ReturnType<typeof usePhotoChoice>;
type PicturePickerProps = {
  picture: ChosenPicture | null;
  photo: PhotoChoice;
  /** Choose a photo, or place the chosen one again. */
  onPhoto: () => void;
  onPostcard: (c: ReadyDream) => void;
};

/** A Dream's picture: your own photo first, or one of the postcards. */
export function PicturePicker({ picture, photo, onPhoto, onPostcard }: PicturePickerProps) {
  return (
    <>
      <OwnPhoto chosen={picture?.kind === 'photo'} onPress={onPhoto} />
      <PhotoProblem photo={photo} />
      <Text variant="smallStrong" accessibilityRole="header">{t.orPostcard}</Text>
      <Postcards chosen={picture?.kind === 'postcard' ? picture.postcard : null} onChoose={onPostcard} />
    </>
  );
}

export function PhotoProblem({ photo }: { photo: PhotoChoice }) {
  if (!photo.problem) return null;
  return <Problem message={photo.problem} action={photo.denied ? copy.photo.settings : undefined} onAction={() => { void Linking.openSettings(); }} />;
}

function OwnPhoto({ chosen, onPress }: { chosen: boolean; onPress: () => void }) {
  const p = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t.ownPhoto}. ${t.ownPhotoLine}`} accessibilityState={{ selected: chosen }} onPress={onPress}
      style={({ pressed }) => [styles.own, { backgroundColor: p.surface, borderColor: chosen ? p.ink : p.muted, borderStyle: chosen ? 'solid' : 'dashed' }, pressed && styles.pressed]}>
      <View style={styles.pile} {...unread}>
        <View style={[styles.print, styles.under, { backgroundColor: p.partnerSoft }]} />
        <View style={[styles.print, styles.over, { backgroundColor: p.you, borderColor: p.surface }]} />
      </View>
      <View style={styles.words}>
        <Text variant="item">{t.ownPhoto}</Text>
        <Text variant="small" tone="muted">{t.ownPhotoLine}</Text>
      </View>
    </Pressable>
  );
}

function Postcards({ chosen, onChoose }: { chosen: string | null; onChoose: (c: ReadyDream) => void }) {
  const roomy = useRoomy();
  return (
    <View style={styles.cards}>
      {postcards.map((c, i) => (
        <View key={c.postcard} style={roomy ? styles.half : styles.whole}>
          <Postcard postcard={c.postcard} title={c.title} selected={chosen === c.postcard} tilt={i % 3 ? 'right' : 'left'} onPress={() => onChoose(c)} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  own: { minHeight: 96, flexDirection: 'row', alignItems: 'center', gap: spacing.lg, borderWidth: 2, borderRadius: radius.card, ...curve, padding: spacing.md },
  pressed: { opacity: 0.6 },
  pile: { width: 92, height: 76 },
  print: { position: 'absolute', height: 56, borderRadius: spacing.sm },
  under: { left: 0, top: spacing.md, width: 56, transform: [{ rotate: '-10deg' }] },
  over: { left: 26, top: spacing.sm, width: 62, borderWidth: 3, transform: [{ rotate: '6deg' }] },
  words: { flex: 1, gap: spacing.xs },
  cards: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.lg },
  half: { width: '48%' },
  whole: { width: '100%' },
});
