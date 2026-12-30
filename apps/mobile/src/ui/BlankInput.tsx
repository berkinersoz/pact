import { TEXT_MAX } from '@pact/core';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Chip } from './Chip';
import { IconButton } from './IconButton';
import { unread, useSvgId } from './Seal';
import { Text } from './Text';
import { gradients, screenMargin, spacing, type, useTheme } from './theme';

type BlankInputProps = {
  label: string;
  value: string;
  placeholder: string;
  ideas: string[];
  hint?: string;
  maxLength?: number;
  canBack: boolean;
  canNext: boolean;
  backLabel: string;
  nextLabel: string;
  onChange: (value: string) => void;
  onBack: () => void;
  onNext: () => void;
};

/** The bar above the keyboard that fills in one blank, with ideas to tap. The screen keeps it above the keyboard. */
export function BlankInput(props: BlankInputProps) {
  const { label, value, placeholder, ideas, hint, maxLength = TEXT_MAX, canBack, canNext, backLabel, nextLabel, onChange, onBack, onNext } = props;
  const p = useTheme();
  const edge = useSvgId('edge');
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={styles.ideas}>
        {ideas.map((idea) => <Chip key={idea} label={idea} selected={idea === value} onPress={() => onChange(idea)} />)}
      </ScrollView>
      <View style={{ backgroundColor: p.surface }}>
        <Svg width="100%" height={3} {...unread}>
          <Defs>
            <LinearGradient id={edge} x1="0" y1="0" x2="1" y2="0">
              {gradients.promise.stops.map((s) => <Stop key={s.offset} offset={s.offset} stopColor={s.color} />)}
            </LinearGradient>
          </Defs>
          <Rect width="100%" height={3} fill={`url(#${edge})`} />
        </Svg>
        <View style={styles.bar}>
          <View style={styles.field}>
            <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={p.muted}
              maxLength={maxLength} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => { if (canNext) onNext(); }}
              selectionColor={p.you} style={[type.item, styles.input, { color: p.ink }]} />
            {hint !== undefined && <Text variant="small" tone="muted">{hint}</Text>}
          </View>
          <IconButton icon="back" label={backLabel} tone="ink" disabled={!canBack} onPress={onBack} />
          <IconButton icon="next" label={nextLabel} tone="ink" disabled={!canNext} onPress={onNext} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ideas: { gap: spacing.sm, paddingHorizontal: screenMargin, paddingVertical: spacing.md },
  bar: { minHeight: 81, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: screenMargin, paddingVertical: spacing.sm },
  field: { flex: 1 },
  // A line height would push the text off centre in a single-line input on iOS.
  input: { lineHeight: undefined, minHeight: 44, padding: 0 },
});
