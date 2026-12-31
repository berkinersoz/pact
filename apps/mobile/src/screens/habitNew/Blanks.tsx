import { MONEY_WORDS } from '@pact/core';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { blanksOf, favourIdeas, firstEmpty, inSentence, isAgreed, needsYes, type Blank, type Draft } from '../../habitDraft';
import { favourParts, promiseParts } from '../../habitSentence';
import type { FavourRow } from '../../types';
import { BlankInput } from '../../ui/BlankInput';
import { Chip } from '../../ui/Chip';
import { IconButton } from '../../ui/IconButton';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Sentence } from '../../ui/Sentence';
import { Text } from '../../ui/Text';
import { spacing, useTheme } from '../../ui/theme';

const t = copy.habitNew;

type BlanksProps = {
  draft: Draft;
  blank: Blank;
  /** Their name, or null while you are alone. */
  partner: string | null;
  partnerId: string | null;
  menu: FavourRow[];
  notice: string | null;
  onChange: (draft: Draft) => void;
  onGo: (part: Blank | 'read') => void;
  onFold: () => void;
};

/** One blank at a time, over the keyboard. */
export function Blanks({ draft, blank, partner, partnerId, menu, notice, onChange, onGo, onFold }: BlanksProps) {
  const p = useTheme();
  const all = blanksOf(partner === null);
  const at = all.indexOf(blank);
  const value = draft[blank];
  const favour = blank === 'favour';
  const ideas: readonly string[] = favour ? favourIdeas(menu) : t[blank].ideas;
  const money = favour && MONEY_WORDS.test(value);
  const ok = value.trim() !== '' && !money;

  const title = favour ? t.favour.title(partner!) : t[blank].title;
  const question = blank !== 'identity' ? t[blank].question : /\b(read|book|page)/i.test(draft.what) ? t.identity.reader : t.identity.question;
  const hint = !favour ? t.hint : menu.some((f) => isAgreed(f.title, menu)) ? t.favour.hint(partner!) : t.favour.hintNew(partner!);
  const under = money ? copy.favours.noMoney : favour && ok && partnerId && needsYes(value, menu, partnerId) ? copy.habit.waitingYes(partner!) : undefined;
  return (
    <Screen title={title} end={<IconButton icon="down" label={t.fold} onPress={onFold} />}
      bar={
        <BlankInput autoFocus label={title} value={value} placeholder={favour ? t.favour.placeholder : t[blank].placeholder} hint={under}
          canBack={at > 0} canNext={ok} backLabel={t.previous} nextLabel={t.next}
          onChange={(words) => onChange({ ...draft, [blank]: words })}
          onBack={() => onGo(all[at - 1]!)}
          onNext={() => onGo(all[at + 1] ?? firstEmpty(draft, partner === null) ?? 'read')} />
      }>
      {favour
        ? <Sentence parts={favourParts(partner!, inSentence(draft.favour))} active={blank} />
        : <Sentence parts={promiseParts(draft)} active={blank} onPart={(id) => onGo(id as Blank)} />}
      {notice !== null && <Problem message={notice} />}
      <Text variant="bodyStrong" accessibilityRole="header">{question}</Text>
      <View style={[styles.ideas, { borderColor: p.line }]}>
        <Text variant="small" tone="muted">{hint}</Text>
        {ideas.map((idea) => <Chip key={idea} label={idea} selected={idea === value} onPress={() => onChange({ ...draft, [blank]: idea })} />)}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ ideas: { gap: spacing.md, borderTopWidth: 1, paddingTop: spacing.lg } });
