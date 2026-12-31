import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon, type IconName } from './Icon';
import { Text, type Tone } from './Text';
import { shadow, sizes, spacing, useTheme, type Palette } from './theme';
import { usePress } from './usePress';

type Ground = 'field' | 'surface' | 'ink' | 'you' | 'onAmber';
type ButtonProps = {
  label: string;
  kind: 'primary' | 'light' | 'dark' | 'pill' | 'danger' | 'onNight';
  /** A pill's colour. */
  on?: Ground;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
  /** When the words alone don't say what they act on: "Undo: Morning walk". */
  a11yLabel?: string;
};

const grounds: Record<Ground, { bg: keyof Palette; tone: Tone; text: keyof Palette }> = {
  field: { bg: 'field', tone: 'ink', text: 'ink' },
  surface: { bg: 'surface', tone: 'ink', text: 'ink' },
  ink: { bg: 'ink', tone: 'onInk', text: 'onInk' },
  you: { bg: 'you', tone: 'onFill', text: 'onFill' },
  onAmber: { bg: 'onAmber', tone: 'onFill', text: 'onFill' },
};
const danger = { bg: 'field', tone: 'danger', text: 'danger' } as const;
const onNight = { bg: 'onNight', tone: 'onFill', text: 'onFill' } as const;
const dark = { bg: 'darkButton', tone: 'onDark', text: 'onNight' } as const;

/** The big buttons are full width; a pill is as wide as its words. */
export function Button({ label, kind, on = 'field', icon, loading = false, disabled = false, onPress, a11yLabel = label }: ButtonProps) {
  const p = useTheme();
  const { style, ...press } = usePress();
  const pill = kind === 'pill';
  const look = kind === 'dark' ? dark : kind === 'danger' ? danger : kind === 'onNight' ? onNight : grounds[pill ? on : kind === 'primary' ? 'ink' : 'surface'];
  const off = loading || disabled;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11yLabel} accessibilityState={{ disabled: off, busy: loading }}
      disabled={off} onPress={onPress} pressRetentionOffset={20} style={pill && styles.hug} {...press}>
      <Animated.View testID="button-box" style={[styles.box, pill ? styles.pill : styles.big,
        { backgroundColor: p[look.bg] }, kind === 'light' && { boxShadow: shadow(p) }, style, disabled && styles.off]}>
        {loading ? <ActivityIndicator color={p[look.text]} /> : icon && <Icon name={icon} size={18} color={p[look.text]} />}
        <Text variant="bodyStrong" tone={look.tone} style={styles.label}>{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hug: { alignSelf: 'flex-start', flexShrink: 1 },
  box: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  big: { minHeight: sizes.button, borderRadius: sizes.button / 2, paddingHorizontal: spacing.xxl },
  pill: { minHeight: sizes.tap, borderRadius: sizes.tap / 2, paddingHorizontal: spacing.lg },
  label: { flexShrink: 1, textAlign: 'center' },
  off: { opacity: 0.4 },
});
