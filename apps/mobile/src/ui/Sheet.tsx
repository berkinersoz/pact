import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { screenMargin, spacing, useTheme } from './theme';

type SheetProps = { title: string; closeLabel: string; onClose: () => void; children: ReactNode; footer?: ReactNode };

/** What is inside a sheet. The route around it opens as a `formSheet`, which brings the system's own sheet. */
export function Sheet({ title, closeLabel, onClose, children, footer }: SheetProps) {
  const p = useTheme();
  const { bottom } = useSafeAreaInsets();
  const end = Math.max(bottom, screenMargin);
  return (
    <View style={[styles.sheet, { backgroundColor: p.bg }]}>
      <View style={styles.head}>
        <Text variant="heading" accessibilityRole="header" style={styles.title}>{title}</Text>
        <IconButton icon="close" label={closeLabel} onPress={onClose} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingBottom: footer ? spacing.lg : end }]}>
        {children}
      </ScrollView>
      {footer !== undefined && <View style={[styles.footer, { paddingBottom: end }]}>{footer}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.xxl, paddingBottom: spacing.md, paddingHorizontal: screenMargin },
  title: { flex: 1 },
  content: { paddingHorizontal: screenMargin, gap: spacing.lg },
  footer: { paddingTop: spacing.md, paddingHorizontal: screenMargin, gap: spacing.sm },
});
