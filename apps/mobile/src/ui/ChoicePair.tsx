import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { Icon } from './Icon';
import { unread } from './Seal';
import { Text } from './Text';
import { curve, radius, spacing, useTheme } from './theme';
import { useRoomy } from './useRoomy';

type Side = 'yours' | 'theirs';
type ChoicePairProps = {
  label: string;
  yours: ReactNode;
  theirs: ReactNode;
  /** Both versions in words, for screen readers. */
  yoursLabel: string;
  theirsLabel: string;
  partner: string;
  /** What your side is called, when it isn't only yours. */
  yoursName?: string;
  value: Side;
  onChange: (value: Side) => void;
};

/** One thing the two of you see differently: your version beside your partner's, one of them chosen. */
export function ChoicePair({ label, yours, theirs, yoursLabel, theirsLabel, partner, yoursName = copy.yours, value, onChange }: ChoicePairProps) {
  const p = useTheme();
  const roomy = useRoomy();
  const side = (id: Side, name: string, words: string, content: ReactNode) => {
    const on = value === id;
    return (
      <Pressable testID={`choice-${id}`} accessibilityRole="radio" accessibilityLabel={`${name}: ${words}`} accessibilityState={{ checked: on }}
        onPress={() => { if (!on) { Haptics.selectionAsync(); onChange(id); } }}
        style={[styles.side, roomy && styles.half,
          { backgroundColor: on ? (id === 'yours' ? p.youSoft : p.partnerSoft) : p.surface, borderColor: on ? p.ink : p.line }]}>
        <View style={styles.top}>
          <Text variant="small" style={styles.name}>{name}</Text>
          {on && <View testID="chosen" {...unread}><Icon name="check" size={18} color={p.ink} /></View>}
        </View>
        {content}
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.all}>
      <Text variant="smallStrong">{label}</Text>
      <View testID="choice-pair" style={[styles.pair, { flexDirection: roomy ? 'row' : 'column' }]}>
        {side('yours', yoursName, yoursLabel, yours)}
        {side('theirs', copy.theirs(partner), theirsLabel, theirs)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: spacing.sm },
  pair: { gap: spacing.sm },
  side: { minHeight: 84, borderRadius: radius.pill, ...curve, borderWidth: 2, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs, justifyContent: 'center' },
  half: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1 },
});
