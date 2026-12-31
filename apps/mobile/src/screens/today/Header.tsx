import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { Button } from '../../ui/Button';
import { Pair } from '../../ui/Pair';
import { spacing } from '../../ui/theme';

/** Who you are, and the way to a new habit. */
export function Header({ alone, onNew }: { alone: boolean; onNew: () => void }) {
  return (
    <View style={styles.row}>
      <Pair size={42} alone={alone} />
      <Button kind="pill" on="ink" icon="plus" label={copy.today.newHabit} onPress={onNew} />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md } });
