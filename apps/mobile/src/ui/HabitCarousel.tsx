import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable, ScrollView, StyleSheet, useWindowDimensions, View,
  type AccessibilityActionEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, Path, Rect } from 'react-native-svg';
import { copy } from '../copy';
import type { HabitState } from '../habitView';
import { Button } from './Button';
import { carouselStops, GAP, nearestStop, sealSize } from './carousel';
import { HoldSeal, type Point } from './HoldSeal';
import { IconButton } from './IconButton';
import { Seal, unread, useSvgId } from './Seal';
import { SEAL_BOX, SEAL_PATH } from './seal';
import { Text, type Tone } from './Text';
import { gradients, screenMargin, spacing, useTheme } from './theme';

export type HabitView = {
  id: string;
  name: string;
  /** "so that I can become …" */
  who: string;
  count: number;
  target: number;
  doneToday: boolean;
  /** One more line, such as "Short first week". */
  note?: string;
  /** Set while it can't be checked in: the other half is open, it rests, or its first day lies ahead. */
  waiting?: { line: string; detail: string; action?: string };
  state?: HabitState;
  /** Check-ins beyond the target. */
  extra?: number;
  /** Only one half is sealed, but it can be checked in. */
  half?: string;
  startsOn?: string;
  /** The check-in of the day shown. */
  checkinId?: string;
  photoPath?: string;
};

type HabitCarouselProps = {
  habits: HabitView[];
  index: number;
  onIndex: (index: number) => void;
  onDone: (id: string, from: Point & { size: number }) => void;
  onUndo: (id: string) => void;
  /** The button of one that waits or rests. */
  onTakeBack?: (id: string) => void;
  onOpen?: (id: string) => void;
  onPhoto?: (id: string) => void;
};

/** Your habits side by side, the next one always peeking in. Hold the current one when it's done. */
export function HabitCarousel({ habits, index, onIndex, onDone, onUndo, onTakeBack, onOpen, onPhoto }: HabitCarouselProps) {
  const p = useTheme();
  const { width } = useWindowDimensions();
  const still = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const count = habits.length;
  const current = Math.max(0, Math.min(index, count - 1));
  const size = sealSize(width);
  const stops = carouselStops(count, width);
  const stop = stops[current] ?? 0;

  /** Only where it opens: iOS jumps to a changed offset, and `scrollTo` would have nothing left to slide. */
  const [start] = useState({ x: stop, y: 0 });

  /** The habit last asked for, so that one swipe is reported once. */
  const asked = useRef(current);
  useEffect(() => {
    asked.current = current;
    scroll.current?.scrollTo({ x: stop, animated: !still });
  }, [current, stop, still]);
  useEffect(() => {
    if (count > 0 && index !== current) onIndex(current);
  }, [count, current, index, onIndex]);

  const go = (next: number) => {
    if (next < 0 || next >= count || next === asked.current) return;
    asked.current = next;
    Haptics.selectionAsync();
    onIndex(next);
  };
  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => go(nearestStop(stops, e.nativeEvent.contentOffset.x));
  /** Let go exactly on a stop, nothing scrolls on, so no scroll end follows. */
  const letGo = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { x } = e.nativeEvent.contentOffset;
    if (stops.some((s) => Math.abs(s - x) < 1)) settle(e);
  };
  const onAction = (e: AccessibilityActionEvent) => {
    if (e.nativeEvent.actionName === 'increment') go(current + 1);
    if (e.nativeEvent.actionName === 'decrement') go(current - 1);
  };

  if (count === 0) return null;
  return (
    <View>
      <ScrollView ref={scroll} testID="carousel" horizontal scrollEnabled={count > 1} showsHorizontalScrollIndicator={false}
        snapToOffsets={stops} decelerationRate="fast" disableIntervalMomentum contentOffset={start}
        onMomentumScrollEnd={settle} onScrollEndDrag={letGo} style={styles.scroll} contentContainerStyle={[styles.content, { minWidth: width }]}>
        {habits.map((h, i) =>
          i === current ? (
            <CurrentHabit key={h.id} habit={h} size={size} onDone={onDone} onUndo={onUndo} onTakeBack={onTakeBack} onOpen={onOpen} onPhoto={onPhoto} />
          ) : (
            <Pressable key={h.id} accessibilityRole="button" accessibilityLabel={copy.habit.show(h.name)} onPress={() => go(i)}>
              <Seal size={size} fill={h.doneToday ? 'you' : 'white'}>
                <Outline habit={h} size={size} />
                <Words habit={h} tone={h.doneToday ? 'onFill' : 'ink'} />
              </Seal>
            </Pressable>
          ),
        )}
      </ScrollView>
      {count > 1 && (
        <View accessible accessibilityRole="adjustable" accessibilityLabel={copy.habit.list}
          accessibilityValue={{ text: copy.habit.position(current + 1, count) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={onAction} style={styles.dots}>
          {habits.map((h, i) => (
            <View key={h.id} style={[styles.dot, { backgroundColor: i === current ? p.ink : p.faint }, i === current && styles.here]} />
          ))}
        </View>
      )}
    </View>
  );
}

type CurrentProps = { habit: HabitView; size: number } & Pick<HabitCarouselProps, 'onDone' | 'onUndo' | 'onTakeBack' | 'onOpen' | 'onPhoto'>;

function CurrentHabit({ habit: h, size, onDone, onUndo, onTakeBack, onOpen, onPhoto }: CurrentProps) {
  const screen = useWindowDimensions();
  const open = onOpen && (() => onOpen(h.id));
  if (h.waiting || h.doneToday) {
    return (
      // The words are the button for a screen reader; the whole seal takes the tap.
      <Pressable accessible={false} onPress={open} testID="seal-tap">
        <Seal size={size} fill={h.waiting ? 'white' : 'you'}>
          <Outline habit={h} size={size} />
          <Words habit={h} tone={h.waiting ? 'ink' : 'onFill'} onOpen={open}>
            {h.waiting ? h.waiting.action !== undefined && (
              <View><Button kind="pill" label={h.waiting.action} onPress={() => onTakeBack?.(h.id)} /></View>
            ) : (
              <View style={styles.buttons}>
                <Button kind="pill" on="onAmber" icon="undo" label={copy.habit.undo} a11yLabel={copy.habit.undoFor(h.name)} onPress={() => onUndo(h.id)} />
                {onPhoto && <IconButton icon="camera" tone="onAmber" label={h.photoPath ? copy.habit.seePhoto(h.name) : copy.habit.addPhoto(h.name)} onPress={() => onPhoto(h.id)} />}
              </View>
            )}
          </Words>
        </Seal>
      </Pressable>
    );
  }
  return (
    <HoldSeal size={size} label={copy.habit.holdLabel(h.name, h.count, h.target)} onOpen={open} outline={<Outline habit={h} size={size} />}
      onDone={(at) => onDone(h.id, { ...(at ?? { x: screen.width / 2, y: screen.height / 2 }), size })}>
      {(tone) => (
        <Words habit={h} tone={tone}>
          <Text variant="smallStrong" tone={tone} maxFontSizeMultiplier={1} style={styles.text}>{copy.habit.hold}</Text>
        </Words>
      )}
    </HoldSeal>
  );
}

const Outline = ({ habit: h, size }: { habit: HabitView; size: number }) =>
  (h.state ? h.state !== 'sealed' : !!h.waiting) ? <HalfOutline size={size} strong={!h.waiting} /> : null;

function Words({ habit: h, tone, onOpen, children }: { habit: HabitView; tone: 'ink' | 'onFill'; onOpen?: () => void; children?: ReactNode }) {
  const quiet: Tone = tone === 'ink' ? 'muted' : tone;
  const top = h.waiting?.line ?? (h.doneToday ? copy.habit.doneToday : copy.habit.progress(h.count, h.target));
  // A seal is widest in the middle: the more there is to say, the smaller it is said,
  // so that the last line still fits where the seal gets narrow.
  const more = Number(h.note !== undefined) + Number(h.who.length > 24);
  const lines = h.name.length > 24 ? 2 : h.name.length > 13 ? 1 : 0; // beyond the first, roughly
  const name = (['display', 'heading', 'item'] as const)[lines === 0 ? 0 : Math.min(2, lines - 1 + more)]!;
  const close = lines + more > 1 && styles.close;
  const said = (
    <>
      <Text variant="smallStrong" tone={tone} maxFontSizeMultiplier={1} style={styles.text}>{top}</Text>
      <Text variant={name} tone={tone} maxFontSizeMultiplier={1} style={styles.text}>{h.name}</Text>
      {h.waiting ? (
        <Text variant="small" tone={quiet} maxFontSizeMultiplier={1} style={styles.text}>{h.waiting.detail}</Text>
      ) : h.half !== undefined ? (
        <Text variant="small" tone={tone} maxFontSizeMultiplier={1} style={styles.text}>{h.half}</Text>
      ) : (
        <View>
          <Text variant="small" tone={quiet} maxFontSizeMultiplier={1} style={styles.text}>{copy.habit.become}</Text>
          <Text variant={h.who.length > 24 ? 'small' : 'item'} tone={tone} maxFontSizeMultiplier={1} style={styles.text}>{h.who}</Text>
        </View>
      )}
      {h.note !== undefined && <Text variant="small" tone={quiet} maxFontSizeMultiplier={1} style={styles.text}>{h.note}</Text>}
    </>
  );
  return (
    <View style={[styles.words, close]}>
      {onOpen
        ? <Pressable accessibilityRole="button" accessibilityLabel={copy.habit.detailsOf(h.name, top)} onPress={onOpen} style={[styles.said, close]}>{said}</Pressable>
        : said}
      {children}
    </View>
  );
}

/** Your half sealed in amber, your partner's still a dashed line. */
function HalfOutline({ size, strong }: { size: number; strong: boolean }) {
  const p = useTheme();
  const half = useSvgId('half');
  return (
    <Svg style={styles.outline} width={size} height={size} viewBox={`0 0 ${SEAL_BOX} ${SEAL_BOX}`} pointerEvents="none" testID="half-outline" {...unread}>
      <Defs>
        <ClipPath id={half}><Rect width={SEAL_BOX / 2} height={SEAL_BOX} /></ClipPath>
      </Defs>
      <Path d={SEAL_PATH} fill="none" stroke={strong ? p.muted : p.faint} strokeWidth={1} strokeDasharray="3 3" />
      <Path d={SEAL_PATH} fill="none" stroke={gradients.youFill.stops[1].color} strokeWidth={2.2} clipPath={`url(#${half})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  scroll: { overflow: 'visible' },
  content: { paddingHorizontal: screenMargin, gap: GAP, justifyContent: 'center' },
  words: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: 34, paddingVertical: spacing.xxl },
  said: { alignItems: 'center', gap: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  close: { gap: spacing.xs },
  text: { textAlign: 'center' },
  outline: { position: 'absolute' },
  dots: { flexDirection: 'row', alignSelf: 'center', alignItems: 'center', gap: spacing.sm, padding: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4 },
  here: { width: 22 },
});
