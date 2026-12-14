import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { copy } from '../src/copy';
import { errorMessage } from '../src/errors';
import { useApiMutation, useCouple, useForfeitItems, useMe } from '../src/queries';
import { Button, Loading, styles } from '../src/ui';

const t = copy.forfeits;

/** Every forfeit the couple could choose, with who approved it. Either partner can veto any item. */
export default function Forfeits() {
  const router = useRouter();
  const me = useMe();
  const couple = useCouple();
  const items = useForfeitItems();
  const approve = useApiMutation<unknown, { itemId: string }>('approveForfeit');
  const veto = useApiMutation<unknown, { itemId: string }>('vetoForfeit');
  const propose = useApiMutation<unknown, { title: string }>('proposeForfeit');
  const [vetoing, setVetoing] = useState<string | null>(null);
  const [own, setOwn] = useState('');

  if (items.isError || couple.isError) {
    return (
      <View style={styles.screen}>
        <Text style={styles.error}>{copy.errors.loadFailed}</Text>
        <Button title={copy.errors.retry} onPress={() => { void items.refetch(); void couple.refetch(); }} />
      </View>
    );
  }
  if (!items.data || !couple.data || !me.data) return <Loading label={copy.loading} />;

  const userId = me.data.userId;
  const partnerId = couple.data.partner?.user_id;
  const premium = couple.data.couple.is_premium === true;
  const visible = items.data.filter((i) => !i.vetoed_by);
  const error = approve.error ?? veto.error ?? propose.error;
  const cleanOwn = own.trim();

  return (
    <ScrollView contentContainerStyle={[styles.screen, { flexGrow: 1 }]}>
      <Button variant="link" title={t.back} onPress={() => router.back()} />
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.body}>{t.intro}</Text>
      {visible.length === 0 && <Text style={styles.body}>{t.empty}</Text>}
      {visible.map((item) => {
        const mine = item.approved_by.includes(userId);
        const theirs = !!partnerId && item.approved_by.includes(partnerId);
        return (
          <View key={item.id} style={{ gap: 4 }}>
            <Text style={styles.label}>{item.title}</Text>
            <Text style={styles.body}>{t.approval(mine, theirs)}</Text>
            {vetoing === item.id ? (
              <>
                <Text style={styles.label}>{t.vetoConfirmTitle(item.title)}</Text>
                <Text style={styles.body}>{t.vetoConfirmBody}</Text>
                <Button title={t.vetoConfirm} disabled={veto.isPending}
                  onPress={() => veto.mutate({ itemId: item.id }, { onSettled: () => setVetoing(null) })} />
                <Button variant="link" title={t.vetoCancel} onPress={() => setVetoing(null)} />
              </>
            ) : (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {!mine && (
                  <Button variant="link" title={t.approve} accessibilityLabel={t.approveLabel(item.title)}
                    disabled={approve.isPending} onPress={() => approve.mutate({ itemId: item.id })} />
                )}
                <Button variant="link" title={t.veto} accessibilityLabel={t.vetoLabel(item.title)}
                  onPress={() => { veto.reset(); setVetoing(item.id); }} />
              </View>
            )}
          </View>
        );
      })}

      {error && <Text style={styles.error}>{errorMessage(error)}</Text>}

      {premium ? (
        <>
          <Text style={styles.label}>{t.ownLabel}</Text>
          <TextInput accessibilityLabel={t.ownLabel} style={styles.input} value={own} onChangeText={setOwn}
            placeholder={t.ownPlaceholder} maxLength={40} />
          <Button title={propose.isPending ? t.adding : t.add} disabled={!cleanOwn || propose.isPending}
            onPress={() => propose.mutate({ title: cleanOwn }, { onSuccess: () => setOwn('') })} />
        </>
      ) : (
        <>
          <Button title={t.addOwn} disabled onPress={() => {}} />
          <Text style={styles.body}>{t.premium}</Text>
          <Text style={styles.body}>{t.premiumNote}</Text>
        </>
      )}
    </ScrollView>
  );
}
