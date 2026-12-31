import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { copy } from '../copy';
import { promiseParts } from '../habitSentence';
import { useMounted } from '../useMounted';
import { Face } from './Face';
import { HoldSeal, type Point } from './HoldSeal';
import { LinkButton } from './LinkButton';
import { Problem } from './Problem';
import { Screen } from './Screen';
import { Sentence } from './Sentence';
import { Text } from './Text';
import { screenMargin, spacing } from './theme';
import { useRoomy } from './useRoomy';
import { Wipe } from './Wipe';

const t = copy.seal;

type SealPromiseProps = {
  title: string;
  heading: string;
  what: string;
  cue: string;
  identity: string;
  /** Whose promise it is. */
  who: 'you' | 'partner';
  onBack?: () => void;
  onClose: () => void;
  problem: string | null;
  /** Saves it. The amber waits until it says whether that worked. */
  onSeal: () => Promise<boolean>;
  /** Dark covers the screen: show what comes next. */
  onCovered: () => void;
  /** Under the seal. */
  children?: ReactNode;
  /** Beside "Tap instead". */
  aside?: (busy: boolean) => ReactNode;
};

/** A promise on its seal, to press and hold. */
export function SealPromise({ title, heading, what, cue, identity, who, onBack, onClose, problem, onSeal, onCovered, children, aside }: SealPromiseProps) {
  const { width, height } = useWindowDimensions();
  const roomy = useRoomy();
  const mounted = useMounted();
  const [busy, setBusy] = useState(false);
  const [from, setFrom] = useState<Point | null>(null);
  const running = useRef(false);

  const size = Math.min(350, width - 2 * screenMargin, roomy ? 350 : 220);
  const seal = async (at: Point | null) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const saved = await onSeal();
    if (!mounted.current) return;
    if (saved) setFrom(at ?? { x: width / 2, y: height / 2 });
    else { running.current = false; setBusy(false); }
  };

  // The words must fit between the scallops: three long blanks take smaller letters.
  const words = what.length + cue.length + identity.length > 56 ? 'item' : 'heading';
  const quiet = (tone: 'ink' | 'onFill') => (tone === 'ink' ? 'muted' : tone);
  return (
    <View style={styles.all}>
      <Screen title={title} onBack={onBack && !busy ? onBack : undefined} onClose={onClose}
        footer={
          <View style={styles.ways}>
            {problem !== null && <Problem message={problem} />}
            <Text variant="bodyStrong" style={styles.middle}>{t.hold}</Text>
            <View style={styles.links}>
              <LinkButton label={t.tap} disabled={busy} onPress={() => void seal(null)} />
              {aside?.(busy)}
            </View>
          </View>
        }>
        <Text variant="display" accessibilityRole="header" style={styles.middle}>{heading}</Text>
        {!roomy && <Sentence parts={promiseParts({ what, cue, identity })} size="heading" />}
        <View style={styles.seal}>
          <HoldSeal size={size} label={t.label(what, cue, identity)} busy={busy} onDone={(at) => void seal(at)}>
            {(tone) => roomy ? (
              <View style={styles.words}>
                <Text variant="small" tone={quiet(tone)} maxFontSizeMultiplier={1.2}>{copy.habit.iWill}</Text>
                <Text variant={words} tone={tone} maxFontSizeMultiplier={1.2} style={styles.middle}>{`${what}, ${cue}`}</Text>
                <Text variant="small" tone={quiet(tone)} maxFontSizeMultiplier={1.2} style={styles.become}>{copy.habit.become}</Text>
                <Text variant={words} tone={tone} maxFontSizeMultiplier={1.2} style={styles.middle}>{identity}</Text>
              </View>
            ) : <Face who={who} size={76} mood="smile" />}
          </HoldSeal>
          {roomy && <View style={styles.face} pointerEvents="none"><Face who={who} size={76} mood={who === 'you' ? 'smile' : 'big'} /></View>}
        </View>
        {children}
      </Screen>
      {from && <Wipe from={from} size={size} onCovered={onCovered} />}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { flex: 1 },
  middle: { textAlign: 'center' },
  seal: { alignItems: 'center' },
  face: { position: 'absolute', right: 0, top: -spacing.md },
  words: { width: '72%', alignItems: 'center' },
  become: { paddingTop: spacing.md },
  ways: { alignItems: 'center', gap: spacing.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
});
