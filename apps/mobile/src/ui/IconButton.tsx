import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon, type IconName } from './Icon';
import { sizes, useTheme } from './theme';
import { usePress } from './usePress';

type IconButtonProps = {
  icon: IconName;
  /** What a screen reader says: the icon alone says nothing. */
  label: string;
  tone?: 'field' | 'surface' | 'ink' | 'youSoft' | 'onAmber';
  disabled?: boolean;
  onPress: () => void;
  testID?: string;
};

export function IconButton({ icon, label, tone = 'field', disabled = false, onPress, testID }: IconButtonProps) {
  const p = useTheme();
  const { style, ...press } = usePress();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
      onPress={onPress} pressRetentionOffset={20} testID={testID} {...press}>
      <Animated.View testID="icon-button-box" style={[styles.box, { backgroundColor: p[tone] }, style, disabled && styles.off]}>
        <Icon name={icon} size={20} color={tone === 'ink' ? p.onInk : tone === 'onAmber' ? p.onFill : p.ink} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { width: sizes.tap, height: sizes.tap, borderRadius: sizes.tap / 2, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
});
