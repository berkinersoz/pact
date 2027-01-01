import { MONEY_WORDS, TEXT_MAX } from '@pact/core';
import { StyleSheet, View } from 'react-native';
import { copy } from '../copy';
import { favourIdeas, needsYes } from '../habitDraft';
import type { FavourRow, MemberRow } from '../types';
import { Chip } from './Chip';
import { Text } from './Text';
import { TextField } from './TextField';
import { spacing } from './theme';
import { useOwnWords } from './useOwnWords';

type FavourPickerProps = {
  value: string;
  /** The favour it is now, before the ideas. */
  first?: string;
  menu: FavourRow[]; partner: MemberRow | null; onChange: (title: string) => void;
};

/** A favour for a habit: what you both said yes to, ideas, or your own words. */
export function FavourPicker({ value, first, menu, partner, onChange }: FavourPickerProps) {
  const more = favourIdeas(menu);
  const ideas = first ? [first, ...more.filter((idea) => idea !== first)] : more;
  const own = useOwnWords(value, ideas, onChange);
  return (
    <View style={styles.all}>
      <View style={styles.ideas}>
        {ideas.map((idea) => <Chip key={idea} label={idea} selected={idea === value} onPress={() => own.pick(idea)} />)}
      </View>
      <TextField label={copy.favours.ownLabel} value={own.field} onChange={own.type} maxLength={TEXT_MAX}
        error={MONEY_WORDS.test(value) ? copy.favours.noMoney : undefined} input={{ returnKeyType: 'done' }} />
      {value.trim() !== '' && partner && needsYes(value, menu, partner.user_id) && <Text variant="small" tone="muted">{copy.habit.waitingYes(partner.display_name)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({ all: { gap: spacing.lg }, ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
