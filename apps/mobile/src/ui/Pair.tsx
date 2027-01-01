import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Face } from './Face';
import { unread } from './Seal';
import { SEAL_BOX, SEAL_PATH } from './seal';
import { useTheme } from './theme';

/** The two of you, side by side. Alone, your partner's place is a dashed line. */
export function Pair({ size, alone }: { size: 42 | 76; alone: boolean }) {
  const p = useTheme();
  return (
    <View style={styles.row} {...unread}>
      <Face who="you" size={size} />
      <View style={{ marginLeft: -size / 5 }}>
        {alone ? (
          <Svg width={size} height={size} viewBox={`0 0 ${SEAL_BOX} ${SEAL_BOX}`}>
            <Path d={SEAL_PATH} fill={p.bg} stroke={p.muted} strokeWidth={2.5} strokeDasharray="6 5" />
          </Svg>
        ) : <Face who="partner" size={size} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } });
