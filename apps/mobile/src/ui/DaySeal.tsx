import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { unread, useSvgId } from './Seal';
import { SEAL_BOX, SEAL_PATH } from './seal';
import { Text } from './Text';
import { sizes, useTheme } from './theme';

type DaySealProps = {
  day: number;
  /** The whole day in words: "Tuesday 29. You: a rest day. Sam: Read 20 pages." */
  label: string;
  you: boolean;
  partner: boolean;
  selected?: boolean;
  /** Only the number: nothing can be sealed yet. */
  future?: boolean;
  onPress?: () => void;
};

/** A day in the calendar: the left half is yours, the right half your partner's. */
export function DaySeal({ day, label, you, partner, selected = false, future = false, onPress }: DaySealProps) {
  const p = useTheme();
  const left = useSvgId('left');
  const right = useSvgId('right');
  const size = 40;
  const half = SEAL_BOX / 2;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={styles.cell}>
      {(!future || selected) && (
        <Svg style={styles.seal} width={size} height={size} viewBox={`0 0 ${SEAL_BOX} ${SEAL_BOX}`} {...unread}>
          <Defs>
            <ClipPath id={left}><Rect width={half} height={SEAL_BOX} /></ClipPath>
            <ClipPath id={right}><Rect x={half} width={half} height={SEAL_BOX} /></ClipPath>
          </Defs>
          {!future && (
            <G>
              <Path testID="half-you" d={SEAL_PATH} fill={you ? p.you : p.dayEmpty} clipPath={`url(#${left})`} />
              <Path testID="half-partner" d={SEAL_PATH} fill={partner ? p.partner : p.dayEmpty} clipPath={`url(#${right})`} />
            </G>
          )}
          {selected && <Path testID="day-ring" d={SEAL_PATH} fill="none" stroke={p.ink} strokeWidth={6} />}
        </Svg>
      )}
      <View pointerEvents="none">
        <Text variant="smallStrong" tone={future ? 'ink' : 'onFill'} maxFontSizeMultiplier={1.4}>{day}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cell: { width: sizes.tap, minHeight: sizes.tap, alignItems: 'center', justifyContent: 'center' },
  seal: { position: 'absolute', overflow: 'visible' },
});
