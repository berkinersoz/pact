import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { Text } from './Text';
import { curve, radius, sizes, spacing, useTheme } from './theme';
import { useAnnounce } from './useAnnounce';

type ToastProps = {
  message: string;
  /** With it the toast stays until it is tapped, so there is time to read it and try again. */
  onPress?: () => void;
  onHide: () => void;
};

const STAY = 4000;

/** A short message at the bottom. The screen places it above the tab bar. */
export function Toast({ message, onPress, onHide }: ToastProps) {
  const p = useTheme();
  useAnnounce(message);
  const hide = useRef(onHide);
  useEffect(() => { hide.current = onHide; });
  const stays = onPress !== undefined;
  useEffect(() => {
    if (stays) return;
    const timer = setTimeout(() => hide.current(), STAY);
    return () => clearTimeout(timer);
  }, [message, stays]);
  const words = <Text variant="bodyStrong" tone="onDark" style={styles.words}>{message}</Text>;
  const box = [styles.box, { backgroundColor: p.darkButton }];
  return (
    <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutDown.duration(150)}>
      <View accessible={!stays} accessibilityRole="alert" accessibilityLiveRegion="polite">
        {stays ? (
          <Pressable accessibilityRole="button" accessibilityLabel={message} onPress={onPress} style={box}>{words}</Pressable>
        ) : (
          <View style={box}>{words}</View>
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: sizes.button, borderRadius: radius.pill, ...curve, justifyContent: 'center', paddingVertical: spacing.md, paddingHorizontal: spacing.xl },
  words: { textAlign: 'center' },
});
