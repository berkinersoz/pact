import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, useWindowDimensions, View, type AccessibilityActionEvent } from 'react-native';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { screenMargin, sizes, spacing, useTheme } from './theme';

type NumberProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  /** The number in words, for screen readers: "8 steps". */
  say: (n: number) => string;
  onChange: (n: number) => void;
};

/** Minus, the number, plus. Screen readers get one control to swipe up and down on. */
export function Stepper({ label, value, min, max, say, less, more, onChange }: NumberProps & { less: string; more: string }) {
  const move = (by: 1 | -1) => {
    const next = value + by;
    if (next < min || next > max) return;
    Haptics.selectionAsync();
    onChange(next);
  };
  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') move(1);
    if (e.nativeEvent.actionName === 'decrement') move(-1);
  };
  return (
    <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: say(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={onAction} style={styles.stepper}>
      <IconButton testID="stepper-less" icon="minus" label={less} tone="surface" disabled={value <= min} onPress={() => move(-1)} />
      <Text variant="hero" style={styles.number}>{value}</Text>
      <IconButton testID="stepper-more" icon="plus" label={more} tone="surface" disabled={value >= max} onPress={() => move(1)} />
    </View>
  );
}

/** Every number in a row, for a short range such as 1 to 7 times a week. */
export function NumberRow({ label, value, min, max, say, onChange }: NumberProps) {
  const p = useTheme();
  const { width } = useWindowDimensions();
  const numbers = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  const oneLine = numbers.length * (sizes.tap + spacing.xs) - spacing.xs <= width - 2 * screenMargin;
  const choose = (n: number) => {
    if (n === value) return;
    Haptics.selectionAsync();
    onChange(n);
  };
  return (
    <View accessibilityLabel={label} style={[styles.row, oneLine && styles.spread]}>
      {numbers.map((n) => {
        const on = n === value;
        return (
          <Pressable key={n} accessibilityRole="button" accessibilityLabel={say(n)} accessibilityState={{ selected: on }} onPress={() => choose(n)}
            style={[styles.dot, { backgroundColor: on ? p.ink : p.surface, borderColor: on ? p.ink : p.line }]}>
            <Text variant="bodyStrong" tone={on ? 'onInk' : 'ink'}>{n}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xxl },
  number: { minWidth: 72, textAlign: 'center', fontVariant: ['tabular-nums'] },
  // Wraps instead of squeezing the 44-point targets on narrow phones and with large text.
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  spread: { justifyContent: 'space-between' },
  dot: { minWidth: sizes.tap, minHeight: sizes.tap, borderRadius: sizes.tap, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
