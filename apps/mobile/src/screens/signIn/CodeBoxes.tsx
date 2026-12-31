import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { copy } from '../../copy';
import { unread } from '../../ui/Seal';
import { Text } from '../../ui/Text';
import { curve, radius, spacing, useTheme } from '../../ui/theme';

export const CODE_LENGTH = 6;

/** Six boxes that are really one field, so autofill, paste and screen readers see a single code. */
export function CodeBoxes({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const p = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View>
      <View style={styles.boxes} {...unread}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <View key={i} testID="code-box"
            style={[styles.box, { backgroundColor: p.surface, borderColor: focused && i === Math.min(value.length, CODE_LENGTH - 1) ? p.ink : p.line }]}>
            <Text variant="sentence" maxFontSizeMultiplier={1.4}>{value[i] ?? ''}</Text>
          </View>
        ))}
      </View>
      {/* Longer than the code, so that a pasted "123 456" isn't cut short before the space goes. */}
      <TextInput accessibilityLabel={copy.signIn.codeLabel} value={value} onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, CODE_LENGTH))}
        maxLength={12} inputMode="numeric" autoComplete="one-time-code" textContentType="oneTimeCode" autoFocus caretHidden
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={[StyleSheet.absoluteFill, styles.field]} />
    </View>
  );
}

const styles = StyleSheet.create({
  boxes: { flexDirection: 'row', gap: spacing.sm },
  box: { flex: 1, maxWidth: 56, minHeight: 64, borderRadius: radius.small, ...curve, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  // Not `opacity: 0`: iOS doesn't let a fully clear view be tapped.
  field: { color: 'transparent', opacity: 0.02 },
});
