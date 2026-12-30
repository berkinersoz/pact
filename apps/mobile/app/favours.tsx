import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { copy } from '../src/copy';
import { errorMessage } from '../src/errors';
import { useApiMutation, useCouple, useFavours, useMe } from '../src/queries';
import { Button, Loading, styles } from '../src/ui';

const t = copy.favours;

/** Every favour the couple could choose, with who said yes. Either partner can remove any of them. */
export default function Favours() {
  const router = useRouter();
  const me = useMe();
  const couple = useCouple();
  const items = useFavours();
  const approve = useApiMutation<unknown, { favourId: string }>('approveFavour');
  const remove = useApiMutation<unknown, { favourId: string }>('removeFavour');
  const propose = useApiMutation<unknown, { title: string }>('proposeFavour');
  const [removing, setRemoving] = useState<string | null>(null);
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
  const visible = items.data.filter((i) => !i.removed_by);
  const error = approve.error ?? remove.error ?? propose.error;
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
            {removing === item.id ? (
              <>
                <Text style={styles.label}>{t.removeConfirmTitle(item.title)}</Text>
                <Text style={styles.body}>{t.removeConfirmBody}</Text>
                <Button title={t.removeConfirm} disabled={remove.isPending}
                  onPress={() => remove.mutate({ favourId: item.id }, { onSettled: () => setRemoving(null) })} />
                <Button variant="link" title={t.removeCancel} onPress={() => setRemoving(null)} />
              </>
            ) : (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {!mine && (
                  <Button variant="link" title={t.approve} accessibilityLabel={t.approveLabel(item.title)}
                    disabled={approve.isPending} onPress={() => approve.mutate({ favourId: item.id })} />
                )}
                <Button variant="link" title={t.remove} accessibilityLabel={t.removeLabel(item.title)}
                  onPress={() => { remove.reset(); setRemoving(item.id); }} />
              </View>
            )}
          </View>
        );
      })}

      {error && <Text style={styles.error}>{errorMessage(error)}</Text>}

      <Text style={styles.label}>{t.ownLabel}</Text>
      <TextInput accessibilityLabel={t.ownLabel} style={styles.input} value={own} onChangeText={setOwn}
        placeholder={t.ownPlaceholder} maxLength={40} />
      <Button title={propose.isPending ? t.adding : t.add} disabled={!cleanOwn || propose.isPending}
        onPress={() => propose.mutate({ title: cleanOwn }, { onSuccess: () => setOwn('') })} />
    </ScrollView>
  );
}
