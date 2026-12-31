import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { inSentence, type Blank, type Draft } from '../../habitDraft';
import { favourParts, promiseParts } from '../../habitSentence';
import { AmberCard } from '../../ui/AmberCard';
import { Button } from '../../ui/Button';
import { Screen } from '../../ui/Screen';
import { Sentence } from '../../ui/Sentence';
import { Text } from '../../ui/Text';
import { spacing } from '../../ui/theme';

const t = copy.habitNew;

export function ReadBack({ draft, partner, onGo, onNext, onClose }: {
  draft: Draft; partner: string | null; onGo: (blank: Blank) => void; onNext: () => void; onClose: () => void;
}) {
  const open = (id: string) => onGo(id as Blank);
  return (
    <Screen title={t.heading} onClose={onClose} footer={<Button kind="primary" label={t.goOn} onPress={onNext} />}>
      <View style={styles.middle}>
        <Sentence parts={promiseParts(draft)} onPart={open} />
        {partner && <Sentence parts={favourParts(partner, inSentence(draft.favour))} onPart={open} />}
      </View>
      <AmberCard>
        <Text variant="body" tone="onFill"><Text variant="bodyStrong" tone="onFill">{t.there}</Text>{` ${t.thereLine}`}</Text>
      </AmberCard>
    </Screen>
  );
}

const styles = StyleSheet.create({ middle: { flexGrow: 1, justifyContent: 'center', gap: spacing.xxxl } });
