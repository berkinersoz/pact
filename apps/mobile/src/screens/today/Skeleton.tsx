import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { copy } from '../../copy';
import { sealSize } from '../../ui/carousel';
import { CARD } from '../../ui/dreamPath';
import { Screen } from '../../ui/Screen';
import { curve, radius, sizes, spacing, useTheme } from '../../ui/theme';

/** Today's shapes while it loads. */
export function Skeleton() {
  const p = useTheme();
  const seal = sealSize(useWindowDimensions().width);
  const ground = { backgroundColor: p.field };
  return (
    <Screen tab>
      <View accessible accessibilityLabel={copy.loading} accessibilityState={{ busy: true }} style={styles.all}>
        <View style={styles.row}>
          <View style={[styles.pill, styles.faces, ground]} />
          <View style={[styles.pill, styles.button, ground]} />
        </View>
        <View style={styles.row}>{Array.from({ length: 7 }, (_, i) => <View key={i} style={[styles.day, ground]} />)}</View>
        <View style={[styles.seal, { width: seal, height: seal, borderRadius: seal / 2 }, ground]} />
        <View style={[styles.card, ground]} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  all: { gap: spacing.xxl },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  pill: { height: sizes.tap, borderRadius: sizes.tap / 2 },
  faces: { width: 74 },
  button: { width: 132 },
  day: { width: 38, height: 38, borderRadius: 19 },
  seal: { alignSelf: 'center' },
  card: { height: CARD.height, borderRadius: radius.card, ...curve },
});
