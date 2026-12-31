import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { useCouple, useJar, useMe } from '../../queries';
import { Button } from '../../ui/Button';
import { Empty } from '../../ui/Empty';
import { Face } from '../../ui/Face';
import { Jar, Shelf, type JarItem } from '../../ui/Jar';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { Offline } from '../../ui/Offline';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { screenMargin, spacing } from '../../ui/theme';

const t = copy.jar;

/** What you two owe each other. Marking favours done comes with settle-up (design.md, D4). */
export function JarTab() {
  const router = useRouter();
  const me = useMe(), couple = useCouple(), jar = useJar();
  const [open, setOpen] = useState<string | null>(null);
  const reads = [me, couple, jar];
  const failing = reads.some((r) => r.isError);
  if (!me.data || !couple.data || !jar.data) {
    return failing ? <LoadFailed onRetry={() => { for (const r of reads) if (r.isError) void r.refetch(); }} /> : <Loading />;
  }
  const { userId } = me.data;
  const partner = couple.data.partner;
  const items: JarItem[] = jar.data.filter((e) => e.status === 'todo').map((e) => ({ id: e.id, text: e.favour?.title ?? '', from: e.owed_by === userId ? 'you' : 'partner' }));
  const owed = items.length > 0;
  const at = Math.max(0, items.findIndex((i) => i.id === open));
  const said = items[at];
  return (
    <Screen tab>
      <View style={styles.head}>
        <Text variant="display" accessibilityRole="header" style={styles.title}>{t.title}</Text>
        {partner && <Button label={copy.favours.title} kind="pill" on="surface" onPress={() => router.push('/favours' as never)} />}
      </View>
      {failing && <Offline message={copy.offline} />}
      <View style={styles.scene}>
        <View style={styles.jar}>
          {owed
            ? <Jar kind="todo" items={items} open label={t.holds(items.length)} onPress={() => setOpen(items[(at + 1) % items.length]!.id)} />
            : <View style={styles.faces}><Face who="you" size={100} />{partner && <Face who="partner" size={100} />}</View>}
        </View>
        <View style={styles.shelf}><Shelf /></View>
      </View>
      {owed ? (
        <View accessibilityLiveRegion="polite" style={styles.words}>
          <Text variant="heading" style={styles.middle}>{said!.text}</Text>
          <Text variant="body" tone="muted" style={styles.middle}>{said!.from === 'you' ? t.fromYou : t.fromThem(partner?.display_name ?? copy.partnerStart)}</Text>
        </View>
      ) : partner
        ? <Empty title={t.empty} line={t.emptyLine} action={t.look} onAction={() => router.push('/favours' as never)} />
        : <Empty title={t.alone} line={t.aloneLine} action={copy.inviteAction} onAction={() => router.push('/onboarding/invite' as never)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.md },
  title: { flex: 1 },
  scene: { alignItems: 'center', paddingTop: spacing.lg },
  jar: { zIndex: 1 },
  shelf: { alignSelf: 'stretch', marginHorizontal: -screenMargin, marginTop: -spacing.xs },
  faces: { flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.huge },
  words: { gap: spacing.xs },
  middle: { textAlign: 'center' },
});
