import { MONEY_WORDS, TEXT_MAX } from '@pact/core';
import { StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { favourIdeas, isAgreed } from '../habitDraft';
import type { FavourRow } from '../types';
import { Chip } from './Chip';
import { Text } from './Text';
import { TextField } from './TextField';
import { spacing } from './theme';

type FavourPickerProps = { value: string; menu: FavourRow[]; partner: string; onChange: (title: string) => void };

/** A favour for a habit: what you both said yes to, ideas, or your own words. */
export function FavourPicker({ value, menu, partner, onChange }: FavourPickerProps) {
  const ideas = favourIdeas(menu);
  const picked = ideas.includes(value);
  return (
    <View style={styles.all}>
      <View style={styles.ideas}>
        {ideas.map((idea) => <Chip key={idea} label={idea} selected={idea === value} onPress={() => onChange(idea)} />)}
      </View>
      <TextField label={copy.favours.ownLabel} value={picked ? '' : value} onChange={onChange} maxLength={TEXT_MAX}
        error={MONEY_WORDS.test(value) ? copy.favours.noMoney : undefined} input={{ returnKeyType: 'done' }} />
      {value.trim() !== '' && !isAgreed(value, menu) && <Text variant="small" tone="muted">{copy.habit.waitingYes(partner)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({ all: { gap: spacing.lg }, ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
