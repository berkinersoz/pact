import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { copy } from '../../copy';
import { sayLongDay } from '../../dates';
import { myHabits, partnerName } from '../../habitView';
import { usePhotoUrl } from '../../photoUrl';
import { weekdayOf } from '../../schedule';
import { uploadProof } from '../../uploadProof';
import { useCheckIn } from '../../useCheckIn';
import { useHabitWorld } from '../../useHabitWorld';
import { useMounted } from '../../useMounted';
import { usePhotoChoice } from '../../usePhotoChoice';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { LoadFailed } from '../../ui/LoadFailed';
import { Loading } from '../../ui/Loading';
import { PhotoProblem } from '../../ui/PicturePicker';
import { Problem } from '../../ui/Problem';
import { Screen } from '../../ui/Screen';
import { Text } from '../../ui/Text';
import { curve, radius, shadow, spacing, useTheme } from '../../ui/theme';

const t = copy.checkinPhoto;

/** A photo of the day you did it. The first one stays. */
export function CheckinPhoto({ id, date }: { id: string; date: string }) {
  const router = useRouter();
  const p = useTheme();
  const { world, failed, retry } = useHabitWorld();
  const { photo: save } = useCheckIn();
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const mounted = useMounted();
  const uploaded = useRef<{ uri: string; path: string } | null>(null);
  const choice = usePhotoChoice((next) => { setProblem(null); setUri(next); });
  const h = world && myHabits(world, date).find((x) => x.id === id);
  // While it saves the week is read again, which already brings the photo.
  const kept = h?.photoPath ?? null;
  const stored = usePhotoUrl(kept);
  if (failed) return <LoadFailed onRetry={retry} />;
  if (!world) return <Loading />;

  const day = copy.schedule.weekdays[weekdayOf(date)]!.name;
  const close = () => router.back();
  const add = async () => {
    if (!uri || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      if (uploaded.current?.uri !== uri) uploaded.current = { uri, path: await uploadProof(world.couple.id, world.userId, uri) };
      const said = await save({ id }, date, uploaded.current.path);
      if (!mounted.current) return;
      if (said) setProblem(said); else close();
    } catch {
      setProblem(copy.photo.failed);
    } finally {
      setBusy(false);
    }
  };
  const shown = uri ?? stored;
  return (
    <Screen title={h?.name ?? ''} onClose={close}
      footer={kept || !h ? undefined : (uri === null
        ? <Button kind="primary" icon="camera" label={t.choose} onPress={() => void choice.choose()} />
        : <>
            <Button kind="light" label={t.another} disabled={busy} onPress={() => void choice.choose()} />
            <Button kind="primary" label={date === world.today ? t.addToday : t.addTo(day)} loading={busy} onPress={() => void add()} />
          </>)}>
      <View>
        <Text variant="display" accessibilityRole="header">{kept ? t.kept : uri ? t.keep : t.title}</Text>
        <Text variant="body" tone="muted">{world.partner ? t.private(partnerName(world)) : t.privateAlone}</Text>
      </View>
      <View style={[styles.card, { backgroundColor: p.surface, boxShadow: shadow(p) }]}>
        <View style={[styles.frame, { backgroundColor: p.field }]}>
          {shown !== null
            ? <Image testID="photo" source={{ uri: shown }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityLabel={t.photoOf(h?.name ?? '')} />
            : <Icon name="camera" size={48} color={p.muted} />}
        </View>
        <Text variant="item">{`${day}, ${sayLongDay(date, world.today)}`}</Text>
      </View>
      <PhotoProblem photo={choice} />
      {problem !== null && <Problem message={problem} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, ...curve, padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg, transform: [{ rotate: '-1.4deg' }] },
  frame: { aspectRatio: 1, borderRadius: radius.small, ...curve, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
