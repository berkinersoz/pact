import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { copy } from '../../copy';
import { Button } from '../../ui/Button';
import { Pair } from '../../ui/Pair';
import { spacing } from '../../ui/theme';
import { usePress } from '../../ui/usePress';

/** Who you are, which leads to Us, and the way to a new habit. */
export function Header({ partner, onUs, onNew }: { partner: string | null; onUs: () => void; onNew: () => void }) {
  const { style, ...press } = usePress();
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.today.faces(partner)} hitSlop={spacing.xs} onPress={onUs} {...press}>
        <Animated.View style={style}><Pair size={42} alone={partner === null} /></Animated.View>
      </Pressable>
      <Button kind="pill" on="ink" icon="plus" label={copy.today.newHabit} onPress={onNew} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md } });
