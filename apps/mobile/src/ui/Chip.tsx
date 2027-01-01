import { Pressable, StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { Text } from './Text';
import { radius, sizes, spacing, useTheme } from './theme';
import { usePress } from './usePress';

/** An idea to tap. Wraps onto more lines when the text is large. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const p = useTheme();
  const { style, ...press } = usePress();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress}
      style={styles.hug} {...press}>
      <Animated.View style={[styles.box,
        { backgroundColor: selected ? p.youSoft : p.surface, borderColor: selected ? p.you : p.line }, style]}>
        <Text variant="body">{label}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hug: { alignSelf: 'flex-start', maxWidth: '100%' },
  box: { minHeight: sizes.tap, justifyContent: 'center', borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 18, paddingVertical: spacing.sm },
});
