import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { confirm } from '../../confirm';
import { copy } from '../../copy';
import type { DreamStage } from '../../dreamView';
import { errorMessage } from '../../errors';
import { differences, versionOf, type Version } from '../../dreamOffers';
import { useApiMutation, useFreshDreams } from '../../queries';
import { Button } from '../../ui/Button';
import { Problem } from '../../ui/Problem';
import { Text } from '../../ui/Text';
import { screenMargin, spacing } from '../../ui/theme';
import type { DreamWorld } from '../../useDreamWorld';
import { Asking } from './Asking';
import { dreamNumber } from './number';
import { Scene } from './Scene';

const t = copy.dream;
type Offer = Version & { dreamId: string; seenOfferId: null };

/** A Dream you two haven't set off for: saved, waiting for a yes, or asking for yours. */
export function NotYet({ world, stage }: { world: DreamWorld; stage: Extract<DreamStage, { kind: 'saved' | 'waiting' | 'asked' | 'reply' }> }) {
  const router = useRouter();
  const send = useApiMutation<unknown, Offer>('sendDreamOffer');
  const discard = useApiMutation<unknown, { dreamId: string }>('discardDream');
  // While it is being agreed, the newest version is the one to look at.
  const dream = stage.kind === 'saved' ? stage.dream : { ...stage.dream, ...pick(stage.offer) };
  const partner = world.partner?.display_name;
  const edit = () => router.push(`/dream/edit?id=${dream.id}` as never);
  const readNow = useFreshDreams();
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  /** Sends the version you are looking at, unless your partner has changed it since. Then that one is shown first. */
  const sendIt = async () => {
    const version = versionOf(dream);
    setProblem(null);
    setChecking(true);
    try {
      const now = (await readNow()).dreams.find((d) => d.id === dream.id);
      if (now?.status !== 'saved' || differences(version, versionOf(now)).length > 0) setProblem(copy.errors.changed);
      else send.mutate({ dreamId: dream.id, seenOfferId: null, ...version });
    } catch {
      setProblem(copy.errors.network);
    } finally {
      setChecking(false);
    }
  };
  const error = send.error ?? discard.error;
  return (
    <View style={styles.all}>
      <Scene dream={dream} taken={0} number={dreamNumber(world.dreams, dream)}>
        <Text variant="heading" accessibilityRole="header">
          {stage.kind === 'saved' ? t.saved : stage.kind === 'waiting' ? t.waiting(partner ?? copy.partner) : t.steps(dream.steps)}
        </Text>
        {stage.kind === 'waiting' && <Text variant="small" tone="muted">{t.steps(dream.steps)}</Text>}
        {stage.kind === 'saved' && !partner && <Text variant="body" tone="muted">{t.aloneLine}</Text>}
      </Scene>
      <View style={styles.actions}>
        {problem && <Problem message={problem} />}
        {error && <Problem message={errorMessage(error)} />}
        {stage.kind === 'saved' && (partner
          ? <Button label={t.sendTo(partner)} kind="primary" loading={checking || send.isPending} onPress={() => void sendIt()} />
          : <Button label={copy.inviteAction} kind="primary" onPress={() => router.push('/onboarding/invite' as never)} />)}
        {(stage.kind === 'asked' || stage.kind === 'reply') && (
          <Asking words={(stage.kind === 'asked' ? t.asks : t.idea)(partner ?? copy.partner)} onPress={() => router.push('/dream/answer' as never)} />
        )}
        {stage.kind === 'waiting' && (
          <>
            <Button label={t.changeIt} kind="light" onPress={edit} />
            {dream.created_by === world.userId && (
              <Button label={t.takeBack} kind="light" loading={discard.isPending}
                onPress={() => confirm({ title: t.takeBackAsk, line: t.takeBackLine, action: t.takeBack, onConfirm: () => discard.mutate({ dreamId: dream.id }) })} />
            )}
          </>
        )}
      </View>
    </View>
  );
}

const pick = ({ name, steps, picture_kind, postcard, photo_path, photo_x, photo_y, photo_zoom }: Extract<DreamStage, { kind: 'waiting' | 'asked' | 'reply' }>['offer']) =>
  ({ name, steps, picture_kind, postcard, photo_path, photo_x, photo_y, photo_zoom });

const styles = StyleSheet.create({ all: { gap: spacing.xl }, actions: { paddingHorizontal: screenMargin, gap: spacing.sm } });
