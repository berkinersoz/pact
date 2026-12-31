import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '../../copy';
import { usePicture } from '../../picture';
import type { DreamRow } from '../../types';
import { Button } from '../../ui/Button';
import { DreamPath } from '../../ui/DreamPath';
import { curve, radius, screenMargin, shadow, spacing, useTheme } from '../../ui/theme';

const t = copy.dream;
type SceneProps = {
  dream: DreamRow; taken: number;
  /** Which Dream it is for the two of you, from 1. */
  number: number;
  onStep?: (step: number) => void;
  /** The card that overlaps the end of the path. */
  children: ReactNode;
};

/** The path from edge to edge, with the way to your other Dreams and to editing this one on top of it. */
export function Scene({ dream, taken, number, onStep, children }: SceneProps) {
  const p = useTheme();
  const router = useRouter();
  const { top } = useSafeAreaInsets();
  const picture = usePicture(dream);
  return (
    <View>
      <DreamPath name={dream.name} steps={dream.steps} taken={taken} picture={picture} onStep={onStep} />
      <View style={[styles.top, { top: top + spacing.xs }]}>
        <Button label={t.number(number)} a11yLabel={t.seeAll(number)} kind="pill" on="surface" icon="down" onPress={() => router.push('/dream/list' as never)} />
        <Button label={t.edit} kind="pill" on="surface" onPress={() => router.push(`/dream/edit?id=${dream.id}` as never)} />
      </View>
      <View style={[styles.card, { backgroundColor: p.surface, boxShadow: shadow(p) }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: screenMargin, right: screenMargin, flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  card: { marginTop: -spacing.huge, marginHorizontal: screenMargin, borderRadius: radius.card, ...curve, paddingVertical: spacing.lg, paddingHorizontal: spacing.lg, gap: spacing.md },
});
