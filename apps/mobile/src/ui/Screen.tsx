import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { copy } from '../copy';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { useTyping } from './useTyping';
import { screenMargin, sizes, spacing, useTheme } from './theme';

type ScreenProps = {
  /** The small title beside the round buttons. The large one belongs to the content. */
  title?: string;
  onBack?: () => void;
  onClose?: () => void;
  /** In the middle of the header, for a row of steps. */
  middle?: ReactNode;
  children: ReactNode;
  /** The main buttons. They stay above the keyboard and the home bar. */
  footer?: ReactNode;
  /** Sits on the keyboard, from edge to edge. */
  bar?: ReactNode;
  /** On the right of the header, before the close button or in place of it. */
  end?: ReactNode;
  /** One of the four tabs: leaves room for the tab bar. */
  tab?: boolean;
  /** For content that goes from edge to edge and under the status bar. */
  bleed?: boolean;
};

/** A whole screen: header, content that scrolls, buttons at the bottom. */
export function Screen({ title, onBack, onClose, middle, children, footer, bar, end: atEnd, tab = false, bleed = false }: ScreenProps) {
  const p = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const head = title !== undefined || onBack !== undefined || onClose !== undefined || middle !== undefined;
  const typing = useTyping();
  const end = Math.max(bottom, screenMargin);
  return (
    <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined} style={[styles.all, { backgroundColor: p.bg }]}>
      {head && (
        <View style={[styles.head, { paddingTop: top + spacing.xs }]}>
          {middle !== undefined && onClose && !onBack && !atEnd && <View style={styles.balance} />}
          {onBack && <IconButton icon="back" label={copy.nav.back} onPress={onBack} />}
          {title !== undefined
            ? <Text variant="smallStrong" tone="muted" accessibilityRole="header" style={styles.title}>{title}</Text>
            : <View style={styles.middle}>{middle}</View>}
          {middle !== undefined && onBack && !onClose && <View style={styles.balance} />}
          {atEnd}
          {onClose && <IconButton icon="close" label={copy.nav.close} onPress={onClose} />}
        </View>
      )}
      <ScrollView style={styles.all} keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          styles.content, !bleed && styles.margins,
          { paddingTop: bleed ? 0 : head ? spacing.xl : top + spacing.lg, paddingBottom: tab ? bottom + sizes.tabBarClearance : footer || bar ? spacing.lg : end },
        ]}>
        {children}
      </ScrollView>
      {footer !== undefined && <View style={[styles.footer, { paddingBottom: tab ? bottom + sizes.tabBarClearance : end }]}>{footer}</View>}
      {bar !== undefined && <View style={{ backgroundColor: p.bg, paddingBottom: typing ? 0 : bottom }}>{bar}</View>}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: screenMargin, paddingBottom: spacing.xs },
  title: { flex: 1, minHeight: sizes.tap, textAlignVertical: 'center', paddingVertical: spacing.md },
  middle: { flex: 1, minHeight: sizes.tap, alignItems: 'center', justifyContent: 'center' },
  /** As wide as the button on the other side, so the middle stays in the middle. */
  balance: { width: sizes.tap },
  content: { flexGrow: 1, gap: spacing.xl },
  margins: { paddingHorizontal: screenMargin },
  footer: { paddingTop: spacing.md, paddingHorizontal: screenMargin, gap: spacing.sm },
});
