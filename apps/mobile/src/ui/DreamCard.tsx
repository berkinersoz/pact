import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, G, Path, SvgXml } from 'react-native-svg';
import { billboard, cardLandscape, scenery } from './art/scenery';
import { CARD, CARD_ROAD, cardSpots } from './dreamPath';
import { Billboard, landmarkOf, type Picture } from './DreamPicture';
import { FaceShape } from './Face';
import { Icon } from './Icon';
import { unread } from './Seal';
import { SEAL_PATH } from './seal';
import { curve, dark, light, radius, shadow, spacing, useTheme } from './theme';
import { usePress } from './usePress';

type DreamCardProps = {
  /** The whole card in words: "A weekend in Lisbon, 2 of 8 steps taken". */
  label: string;
  /** The line under the picture, in `onDark`. */
  line: ReactNode;
  steps: number;
  taken: number;
  picture: Picture;
  /** Without it the card is only a picture. */
  onPress?: () => void;
};

export function DreamCard({ label, line, steps, taken, picture, onPress }: DreamCardProps) {
  const p = useTheme();
  const { style, ...press } = usePress();
  const [width, setWidth] = useState<number>(CARD.width);
  const k = width / CARD.width;
  const landmark = landmarkOf(picture);
  const colours = scenery(p === dark);
  const xml = useMemo(() => cardLandscape(landmark, colours, CARD_ROAD), [landmark, colours]);
  const spots = cardSpots(steps);
  const here = spots[Math.min(taken, steps - 1)]!;
  // As a button the card is one thing to a screen reader. As a picture, only the drawing is: the line may hold a button.
  const drawing = onPress ? unread : { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label };
  const card = (
    <Animated.View style={[styles.card, { backgroundColor: p.plum, boxShadow: shadow(p) }, style]}>
      <View style={{ height: CARD.height * k }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...drawing}>
        <SvgXml xml={xml} width={width} height={CARD.height * k} />
        {landmark === null && (
          <View style={[styles.at, { left: (218 + billboard.x * 0.33) * k, top: (-38 + billboard.y * 0.33) * k }]}>
            <Billboard picture={picture} scale={0.33 * k} />
          </View>
        )}
        <Svg style={styles.at} width={width} height={CARD.height * k} viewBox={`0 0 ${CARD.width} ${CARD.height}`}>
          {spots.map((s, i) => {
            const next = i === taken;
            const scale = next ? 0.2 : 0.16;
            return (
              <G key={i}>
                {next && <Circle cx={s.x} cy={s.y} r={15} fill={light.onAmber} />}
                <G transform={`translate(${s.x - 50 * scale} ${s.y - 50 * scale}) scale(${scale})`}>
                  <Path d={SEAL_PATH} fill={i < taken ? p.you : light.surface} />
                  {i < taken && <Path testID="tick" d="M30 51l14 14 27-29" fill="none" stroke={p.onFill} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />}
                </G>
              </G>
            );
          })}
          <G transform={`translate(${here.x - 31} ${here.y - 43}) scale(0.3)`}><FaceShape who="you" /></G>
          <G transform={`translate(${here.x - 7} ${here.y - 44}) scale(0.3)`}><FaceShape who="partner" /></G>
        </Svg>
      </View>
      <View style={styles.line}>
        <View style={styles.words}>{line}</View>
        {onPress && <Icon name="next" color={p.onNight} />}
      </View>
    </Animated.View>
  );
  if (!onPress) return card;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} {...press}>{card}</Pressable>;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...curve, overflow: 'hidden' },
  at: { position: 'absolute' },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm, paddingBottom: spacing.lg, paddingHorizontal: spacing.lg },
  words: { flex: 1 },
});
