import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

// Minimal shared building blocks; screens in later tasks reuse them.

export const colors = {
  bg: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  primary: '#208AEF',
  danger: '#B91C1C',
  border: '#D1D5DB',
};

export function Screen({ children }: { children: ReactNode }) {
  return <View style={styles.screen}>{children}</View>;
}

export function Button(props: { title: string; onPress: () => void; disabled?: boolean; variant?: 'primary' | 'link'; accessibilityLabel?: string }) {
  const link = props.variant === 'link';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[link ? styles.link : styles.button, props.disabled && styles.disabled]}
    >
      <Text style={link ? styles.linkText : styles.buttonText}>{props.title}</Text>
    </Pressable>
  );
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={[styles.screen, styles.center]}>
      <ActivityIndicator accessibilityLabel={label} />
    </View>
  );
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: 24, paddingTop: 72, gap: 12 },
  center: { alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  body: { fontSize: 16, color: colors.muted },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 14, fontSize: 18, color: colors.text,
  },
  error: { fontSize: 14, color: colors.danger },
  button: { backgroundColor: colors.primary, borderRadius: 10, padding: 16, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  link: { padding: 8, alignItems: 'center' },
  linkText: { color: colors.primary, fontSize: 15 },
  disabled: { opacity: 0.5 },
});
