import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import type { Blank, Draft } from '../../habitDraft';
import { promiseParts } from '../../habitSentence';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { Sentence } from '../../ui/Sentence';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';

const t = copy.habitNew;

export function Start({ draft, partner, onGo, onNext, onClose }: {
  draft: Draft; partner: string | null; onGo: (blank: Blank) => void; onNext: () => void; onClose: () => void;
}) {
  const p = useTheme();
  return (
    <Screen title={t.heading} onClose={onClose} footer={<Button kind="primary" label={t.define} onPress={onNext} />}>
      <View style={styles.middle}><Sentence parts={promiseParts(draft)} onPart={(id) => onGo(id as Blank)} /></View>
      <View style={[styles.note, { backgroundColor: p.surface, borderColor: p.line }]}>
        <Text variant="body">{partner ? t.four(partner) : t.three}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  middle: { flexGrow: 1, justifyContent: 'center' },
  note: { borderWidth: 1, borderRadius: radius.pill, ...curve, paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
});
