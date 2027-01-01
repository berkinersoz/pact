import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { SEAL_BOX, SEAL_PATH } from './seal';
import { gradients, light, useTheme, type Palette } from './theme';

export type SealFill = 'white' | 'you' | 'partner' | 'dark' | 'off' | 'next' | 'ahead';

/** The outlined states are paper on the Dream's hills: the same in both modes. */
const paint = (fill: SealFill, p: Palette, amber: string) =>
  ({
    white: { fill: p.surface },
    you: { fill: amber },
    partner: { fill: p.partner },
    dark: { fill: p.night },
    off: { fill: p.ringOff },
    next: { fill: light.youSoft, stroke: light.onFill, strokeWidth: 4 },
    ahead: { fill: light.bg, stroke: light.muted, strokeWidth: 4, strokeDasharray: '8 7' },
  })[fill];

/** An id for an SVG definition. Two gradients with one id on a screen would mix up. */
export const useSvgId = (name: string) => name + useId().replace(/\W/g, '');

/** The amber fill, top to bottom. Use it as `url(#id)` in the same Svg. */
export function AmberFill({ id }: { id: string }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      {gradients.youFill.stops.map((s) => <Stop key={s.offset} offset={s.offset} stopColor={s.color} />)}
    </LinearGradient>
  );
}

/** Pact's shape. Children are centred on top of it. */
export function Seal({ size, fill, children, testID }: { size: number; fill: SealFill; children?: ReactNode; testID?: string }) {
  const p = useTheme();
  const amber = useSvgId('amber');
  return (
    <View style={{ width: size, height: size }} testID={testID}>
      <Svg width={size} height={size} viewBox={`0 0 ${SEAL_BOX} ${SEAL_BOX}`} {...unread}>
        {fill === 'you' && <Defs><AmberFill id={amber} /></Defs>}
        <Path testID="seal-outline" d={SEAL_PATH} {...paint(fill, p, `url(#${amber})`)} />
      </Svg>
      {children !== undefined && <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>}
    </View>
  );
}

/** For drawings that say nothing a screen reader should read. */
export const unread = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
