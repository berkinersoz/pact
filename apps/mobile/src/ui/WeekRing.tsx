import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { RING_BOX, RING_STROKE, ringArcs, type Arc } from './arcs';
import { unread } from './Seal';
import { useTheme } from './theme';

type Stroke = { path: string; color: string; opacity?: number };

function Ring({ strokes, size, children }: { strokes: Stroke[]; size: number; children?: ReactNode }) {
  return (
    <View style={[styles.ring, { width: size, height: size }]}>
      <Svg style={StyleSheet.absoluteFill} width={size} height={size} viewBox={`0 0 ${RING_BOX} ${RING_BOX}`} {...unread}>
        {strokes.map((s) => (
          <Path key={s.path} d={s.path} fill="none" stroke={s.color} strokeOpacity={s.opacity ?? 1} strokeWidth={RING_STROKE} strokeLinecap="round" />
        ))}
      </Svg>
      {children}
    </View>
  );
}

/** One arc for each time in the week, on a dark screen. More than the target is a full ring. */
export function WeekRing({ count, target, label, size = RING_BOX, children }: {
  count: number; target: number; label: string; size?: number; children?: ReactNode;
}) {
  const p = useTheme();
  return (
    <View accessible accessibilityLabel={label}>
      <Ring size={size} strokes={ringArcs(target).map((a, i) => ({ path: a.path, color: i < count ? p.you : p.ringOff }))}>{children}</Ring>
    </View>
  );
}

/** Sealing a habit: your half on the left, your partner's on the right. The words around it say who has sealed. */
export function HalfRing({ you, partner, size = RING_BOX, children }: { you: boolean; partner: boolean; size?: number; children?: ReactNode }) {
  const p = useTheme();
  const [right, left] = ringArcs(2) as [Arc, Arc];
  const faint = 0.38;
  return (
    <Ring size={size} strokes={[
      { path: left.path, color: p.you, opacity: you ? 1 : faint },
      { path: right.path, color: p.partner, opacity: partner ? 1 : faint },
    ]}>{children}</Ring>
  );
}

const styles = StyleSheet.create({ ring: { alignItems: 'center', justifyContent: 'center' } });
