import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from './Button';
import { Text } from './Text';
import { spacing } from './theme';

type EmptyProps = { title: string; line: string; action: string; onAction: () => void; art?: ReactNode };

/** Nothing here yet: what belongs here, and the one thing to do about it. */
export function Empty({ title, line, action, onAction, art }: EmptyProps) {
  return (
    <View style={styles.box}>
      {art !== undefined && <View style={styles.art}>{art}</View>}
      <Text variant="display" accessibilityRole="header" style={styles.words}>{title}</Text>
      <Text variant="body" tone="muted" style={styles.words}>{line}</Text>
      <Button label={action} kind="primary" onPress={onAction} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.lg },
  art: { alignItems: 'center' },
  words: { textAlign: 'center' },
});
