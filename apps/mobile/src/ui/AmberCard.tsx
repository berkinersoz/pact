import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Rect } from 'react-native-svg';
import { AmberFill, unread, useSvgId } from './Seal';
import { curve, radius, spacing } from './theme';

/** A few words on the amber of your own seal. Its text uses `onFill`. */
export function AmberCard({ children }: { children: ReactNode }) {
  const amber = useSvgId('card');
  const [size, setSize] = useState({ width: 0, height: 0 });
  return (
    <View style={styles.card} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      <Svg style={StyleSheet.absoluteFill} width={size.width} height={size.height} {...unread}>
        <Defs><AmberFill id={amber} /></Defs>
        <Rect width={size.width} height={size.height} fill={`url(#${amber})`} />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.pill, ...curve, overflow: 'hidden', paddingHorizontal: spacing.xl, paddingVertical: spacing.lg },
});
