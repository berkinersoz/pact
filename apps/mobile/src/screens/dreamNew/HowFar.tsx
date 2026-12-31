import { STEPS_DEFAULT, STEPS_MAX, STEPS_MIN } from '@pact/core';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { Chip } from '../../ui/Chip';
import { DreamCard } from '../../ui/DreamCard';
import { Stepper } from '../../ui/Stepper';
import { Text } from '../../ui/Text';
import { spacing } from '../../ui/theme';
import type { Draft } from './draft';

const t = copy.dreamNew;
const quick = [{ label: t.short, steps: STEPS_MIN }, { label: t.steady, steps: STEPS_DEFAULT }, { label: t.big, steps: STEPS_MAX }];

/** 4 to 12 steps, with the path they make and the earliest day it can end. */
export function HowFar({ draft, arrives, onChange }: { draft: Draft; arrives: string; onChange: (steps: number) => void }) {
  return (
    <>
      <Text variant="display" accessibilityRole="header">{t.stepsQuestion}</Text>
      {draft.picture && (
        <DreamCard label={`${draft.name}, ${copy.dream.steps(draft.steps)}`} steps={draft.steps} taken={0} picture={draft.picture}
          line={<Text variant="item" tone="onDark">{draft.name}</Text>} />
      )}
      <Stepper label={t.stepsLabel} value={draft.steps} min={STEPS_MIN} max={STEPS_MAX} say={copy.dream.steps} less={t.fewer} more={t.more} onChange={onChange} />
      <View style={styles.quick}>
        {quick.map((q) => <Chip key={q.steps} label={q.label} selected={q.steps === draft.steps} onPress={() => onChange(q.steps)} />)}
      </View>
      <Text variant="body" accessibilityLiveRegion="polite" style={styles.words}>{t.arrives(arrives)}</Text>
    </>
  );
}

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  words: { textAlign: 'center' },
});
