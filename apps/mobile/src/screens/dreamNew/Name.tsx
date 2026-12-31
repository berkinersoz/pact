import { DREAM_NAME_MAX } from '@pact/core';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { Postcard } from '../../ui/Postcard';
import { Problem } from '../../ui/Problem';
import { unread } from '../../ui/Seal';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { curve, radius, spacing, useTheme } from '../../ui/theme';
import { useRoomy } from '../../ui/useRoomy';
import type { usePhotoChoice } from '../../usePhotoChoice';
import { postcards, withPostcard, type Draft } from './draft';

const t = copy.dreamNew;
type NameProps = { draft: Draft; onChange: (draft: Draft) => void; photo: ReturnType<typeof usePhotoChoice> };

export function Name({ draft, onChange, photo }: NameProps) {
  return (
    <>
      <Text variant="display" accessibilityRole="header">{t.nameQuestion}</Text>
      <TextField label={t.nameLabel} value={draft.name} onChange={(name) => onChange({ ...draft, name })} placeholder={t.namePlaceholder}
        size="heading" maxLength={DREAM_NAME_MAX} input={{ returnKeyType: 'done' }} />
      <OwnPhoto chosen={draft.picture?.kind === 'photo'} onPress={photo.choose} />
      <PhotoProblem photo={photo} />
      <Text variant="smallStrong" accessibilityRole="header">{t.orPostcard}</Text>
      <Postcards chosen={draft.picture?.kind === 'postcard' ? draft.picture.postcard : null} onChoose={(c) => onChange(withPostcard(draft, c))} />
    </>
  );
}

export function PhotoProblem({ photo }: { photo: ReturnType<typeof usePhotoChoice> }) {
  if (!photo.problem) return null;
  return <Problem message={photo.problem} action={photo.denied ? copy.photo.settings : undefined} onAction={() => { void Linking.openSettings(); }} />;
}

export function OwnPhoto({ chosen, onPress }: { chosen: boolean; onPress: () => void }) {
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

export function Postcards({ chosen, onChoose }: { chosen: string | null; onChoose: (c: (typeof postcards)[number]) => void }) {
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
