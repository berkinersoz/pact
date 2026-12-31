import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NightScreen } from './NightScreen';
import { Text } from './Text';
import { screenMargin, spacing } from './theme';

type NightMomentProps = { title: string; heading: string; line: string; art: ReactNode; actions: ReactNode; children?: ReactNode };

/** Something the two of you have just agreed: a picture, one sentence, and what comes next. Dark in both modes. */
export function NightMoment({ title, heading, line, art, actions, children }: NightMomentProps) {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <NightScreen>
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={[styles.content, { paddingTop: top + spacing.lg }]}>
        <Text variant="bodyStrong" tone="onDark" style={styles.middle}>{title}</Text>
        <View style={styles.art}>{art}</View>
        <Text variant="display" tone="onDark" accessibilityRole="header" style={styles.middle}>{heading}</Text>
        <Text variant="body" tone="onDark" style={styles.middle}>{line}</Text>
        {children}
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: Math.max(bottom, screenMargin) }]}>{actions}</View>
    </NightScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: spacing.xxl, paddingBottom: spacing.xl, gap: spacing.md },
  middle: { textAlign: 'center' },
  art: { flexGrow: 1, minHeight: 280, alignItems: 'center', justifyContent: 'center' },
  actions: { paddingHorizontal: screenMargin, paddingTop: spacing.md, gap: spacing.sm },
});
