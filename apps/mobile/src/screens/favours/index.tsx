import { FAVOUR_PRESETS, MONEY_WORDS, TEXT_MAX } from '@pact/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { confirm } from '../../confirm';
import { copy } from '../../copy';
import { errorMessage } from '../../errors';
import { useApiMutation, useCouple, useFavours, useMe } from '../../queries';
import type { FavourRow } from '../../types';
import { Button } from '../../ui/Button';
import { IconButton } from '../../ui/IconButton';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Problem } from '../../ui/Problem';
import { Group, Row } from '../../ui/Row';
import { Sheet } from '../../ui/Sheet';
import { Text } from '../../ui/Text';
import { TextField } from '../../ui/TextField';
import { spacing } from '../../ui/theme';

const t = copy.favours;
type OneFavour = { favourId: string };

/** Every favour you two could owe each other, by who has said yes. */
export function Favours() {
  const router = useRouter();
  const me = useMe(), couple = useCouple(), items = useFavours();
  const approve = useApiMutation<unknown, OneFavour>('approveFavour');
  const remove = useApiMutation<unknown, OneFavour>('removeFavour');
  const propose = useApiMutation<unknown, { title: string }>('proposeFavour');
  const [own, setOwn] = useState('');

  if (!items.data || !couple.data || !me.data) {
    return items.isError || couple.isError || me.isError
      ? <LoadFailed onRetry={() => { void items.refetch(); void couple.refetch(); void me.refetch(); }} />
      : <Loading />;
  }
  const { userId } = me.data;
  const partner = couple.data.partner;
  const menu = items.data.filter((f) => !f.removed_by);
  const mine = (f: FavourRow) => f.approved_by.includes(userId);
  const theirs = (f: FavourRow) => !!partner && f.approved_by.includes(partner.user_id);

  const title = own.trim();
  const problem = MONEY_WORDS.test(title) ? t.noMoney
    : menu.some((f) => f.title.toLowerCase() === title.toLowerCase()) ? t.already : undefined;
  const failure = approve.error ?? remove.error ?? propose.error;

  const ask = (f: FavourRow) => confirm({
    title: t.removeAsk(f.title), line: t.removeLine, action: t.remove, onConfirm: () => remove.mutate({ favourId: f.id }),
  });
  const section = (name: string, list: FavourRow[], canSayYes: boolean, on: 'you' | 'field' = 'you') => list.length > 0 && (
    <View style={styles.part}>
      <Text variant="heading" accessibilityRole="header">{name}</Text>
      <Group>
        {list.map((f) => (
          <Row key={f.id} label={f.title} end={
            <>
              {canSayYes && (
                <Button label={t.yes} a11yLabel={t.yesTo(f.title)} kind="pill" on={on} loading={approve.isPending && approve.variables.favourId === f.id}
                  disabled={approve.isPending} onPress={() => approve.mutate({ favourId: f.id })} />
              )}
              <IconButton icon="close" label={t.removeLabel(f.title)} tone="surface" disabled={remove.isPending} onPress={() => ask(f)} />
            </>
          } />
        ))}
      </Group>
    </View>
  );
  return (
    <Sheet title={t.title} closeLabel={copy.nav.close} onClose={() => router.back()}>
      <Text variant="body" tone="muted">{t.intro}</Text>
      {failure && <Problem message={errorMessage(failure)} />}
      {partner && section(t.theySaidYes(partner.display_name), menu.filter((f) => theirs(f) && !mine(f)), true)}
      {partner && section(t.both, menu.filter((f) => theirs(f) && mine(f)), false)}
      {section(partner ? t.waitingFor(partner.display_name) : t.youSaidYes, menu.filter((f) => mine(f) && !theirs(f)), false)}
      <View style={styles.part}>
        <TextField label={t.ownLabel} value={own} onChange={(v) => { setOwn(v); propose.reset(); }} placeholder={FAVOUR_PRESETS[0]} error={problem} maxLength={TEXT_MAX}
          input={{ returnKeyType: 'done' }} />
        <Button label={t.add} kind="primary" loading={propose.isPending} disabled={!title || problem !== undefined}
          onPress={() => propose.mutate({ title }, { onSuccess: () => setOwn('') })} />
      </View>
      {section(t.ideas, menu.filter((f) => !mine(f) && !theirs(f)), true, 'field')}
    </Sheet>
  );
}

const styles = StyleSheet.create({ part: { gap: spacing.md, paddingTop: spacing.sm } });
