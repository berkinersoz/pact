import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { unread, useSvgId } from './Seal';
import { useTheme } from './theme';

/** The ground of sealed and done screens: dark in both modes, with fine dots. Text on it uses `onDark`. */
export function NightScreen({ children }: { children: ReactNode }) {
  const p = useTheme();
  const dots = useSvgId('dots');
  return (
    <View style={[styles.screen, { backgroundColor: p.night }]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" {...unread}>
        <Defs>
          <Pattern id={dots} width={11} height={11} patternUnits="userSpaceOnUse">
            <Circle cx={5.5} cy={5.5} r={0.75} fill={p.nightDots} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${dots})`} />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
