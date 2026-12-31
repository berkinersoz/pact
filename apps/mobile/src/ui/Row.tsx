import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Icon } from './Icon';
import { Text } from './Text';
import { curve, radius, spacing, useTheme } from './theme';

type RowProps = {
  label: string;
  /** A second line under the label. */
  detail?: string;
  /** What it is set to, on the right. */
  value?: string;
  tone?: 'ink' | 'danger';
  onPress?: () => void;
  /** A switch, a small button or a picture on the right. */
  end?: ReactNode;
  a11yLabel?: string;
};

/** One line of a list. With `onPress` the whole line is the button. */
export function Row({ label, detail, value, tone = 'ink', onPress, end, a11yLabel }: RowProps) {
  const p = useTheme();
  const large = useWindowDimensions().fontScale > 1.2;
  const row = [styles.row, large && styles.wrap];
  const inside = (
    <>
      <View style={[styles.words, large && styles.most]}>
        <Text variant={tone === 'danger' ? 'bodyStrong' : 'body'} tone={tone}>{label}</Text>
        {detail !== undefined && <Text variant="small" tone="muted">{detail}</Text>}
      </View>
      {value !== undefined && <Text variant="small" tone="muted" style={[styles.value, large && styles.under]}>{value}</Text>}
      {end}
      {onPress && tone === 'ink' && end === undefined && <Icon name="next" size={18} color={p.muted} />}
    </>
  );
  if (!onPress) return <View style={row}>{inside}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11yLabel ?? [label, value].filter(Boolean).join(', ')} accessibilityHint={detail}
      onPress={onPress} style={({ pressed }) => [row, pressed && styles.pressed]}>
      {inside}
    </Pressable>
  );
}

/** Rows that belong together, on one ground with a hairline between them. */
export function Group({ children }: { children: ReactNode }) {
  const p = useTheme();
  return (
    <View style={[styles.group, { backgroundColor: p.surface }]}>
      {Children.toArray(children).map((child, i) => (
        <View key={i} style={i > 0 && { borderTopWidth: 1, borderColor: p.line }}>{child}</View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderRadius: radius.pill, ...curve, paddingHorizontal: spacing.lg },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  pressed: { opacity: 0.6 },
  /** With large text a switch still fits beside the words; a value or buttons go under them. */
  wrap: { flexWrap: 'wrap' },
  most: { flexBasis: '60%' },
  words: { flex: 1, gap: 2 },
  value: { flexShrink: 1, maxWidth: '55%', textAlign: 'right' },
  under: { maxWidth: '100%', textAlign: 'left' },
});
