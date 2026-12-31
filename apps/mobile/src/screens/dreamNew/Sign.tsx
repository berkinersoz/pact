import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import type { ChosenPicture } from '../../picture';
import { DreamCard } from '../../ui/DreamCard';
import { Face } from '../../ui/Face';
import { Problem } from '../../ui/Problem';
import { Text } from '../../ui/Text';
import { curve, radius, shadow, spacing, useTheme } from '../../ui/theme';

const t = copy.dreamNew;
type SignProps = {
  name: string; picture: ChosenPicture; steps: number; arrives: string;
  /** How many of your habits and of your partner's count. */
  counting: [number, number];
  you: string;
  /** Null when it is only saved. */
  partner: string | null;
  sent: boolean;
  problem: string | null;
};

/** The whole Dream on one card, ready for both names. */
export function Sign({ name, picture, steps, arrives, counting, you, partner, sent, problem }: SignProps) {
  const p = useTheme();
  return (
    <>
      <Text variant="display" accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.middle}>{sent && partner ? t.sent(partner) : t.ready}</Text>
      <View style={[styles.card, { backgroundColor: p.surface, boxShadow: shadow(p) }]}>
        <DreamCard label={`${name}, ${copy.dream.steps(steps)}`} steps={steps} taken={0} picture={picture} line={<Text variant="heading" tone="onDark">{name}</Text>} />
        <View style={styles.words}>
          <Text variant="body" tone="muted">{t.summary(steps, arrives)}</Text>
          {partner && counting[0] + counting[1] > 0 && <Text variant="body" tone="muted">{t.counted(counting[0], counting[1], partner)}</Text>}
        </View>
        {partner && (
          <View style={[styles.names, { borderColor: p.line }]}>
            <Signature who="you" name={you} state={sent ? t.signed : t.nextToSign} />
            <Signature who="partner" name={partner} state={sent ? t.nextToSign : t.invited} />
          </View>
        )}
      </View>
      {problem !== null && <Problem message={problem} />}
      <Text variant="small" style={styles.middle}>{partner ? t.theyCan(partner) : t.keepsIt}</Text>
    </>
  );
}

function Signature({ who, name, state }: { who: 'you' | 'partner'; name: string; state: string }) {
  return (
    <View accessible style={styles.signature}>
      <Face who={who} size={42} />
      <Text variant="bodyStrong" style={styles.name}>{name}</Text>
      <Text variant="small" tone="muted">{state}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { textAlign: 'center' },
  card: { borderRadius: radius.sheet, ...curve, padding: spacing.sm, gap: spacing.md },
  words: { paddingHorizontal: spacing.md, gap: spacing.xs },
  names: { borderTopWidth: 2, borderStyle: 'dashed', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  signature: { minHeight: 56, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  name: { flex: 1 },
});
