import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Text } from './Text';
import { curve, radius, spacing, type, useTheme } from './theme';

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** What is wrong, under the field. What was typed stays. */
  error?: string;
  size?: 'body' | 'heading';
  maxLength?: number;
  /** Keyboard, autofill and submit settings. */
  input?: Omit<TextInputProps, 'value' | 'onChangeText' | 'style'>;
};

export function TextField({ label, value, onChange, placeholder, error, size = 'body', maxLength, input }: TextFieldProps) {
  const p = useTheme();
  return (
    <View style={styles.all}>
      <Text variant="smallStrong" accessible={false}>{label}</Text>
      <TextInput {...input} accessibilityLabel={label} accessibilityHint={error} value={value} onChangeText={onChange} placeholder={placeholder}
        placeholderTextColor={p.muted} selectionColor={p.you} maxLength={maxLength}
        style={[size === 'heading' ? type.heading : type.item, styles.field, { color: p.ink, backgroundColor: p.surface, borderColor: error ? p.danger : p.ink }]} />
      {error !== undefined && (
        <Text variant="small" tone="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: spacing.sm },
  // A line height would push the text off centre in a single-line input on iOS.
  field: { lineHeight: undefined, minHeight: 58, borderWidth: 1.5, borderRadius: radius.pill, ...curve, paddingHorizontal: spacing.xl, paddingVertical: spacing.sm },
});
