import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { useTheme } from './theme';

const PATIENCE = 500;

/** The first load of a screen. Most loads are over before the spinner would show, so it waits a moment. */
export function Loading({ label = copy.loading }: { label?: string }) {
  const p = useTheme();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PATIENCE);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View accessible accessibilityLabel={label} accessibilityState={{ busy: true }} style={[styles.all, { backgroundColor: p.bg }]}>
      {slow && <ActivityIndicator color={p.muted} />}
    </View>
  );
}

const styles = StyleSheet.create({ all: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
