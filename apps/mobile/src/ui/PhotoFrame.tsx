import { Host, Slider } from '@expo/ui';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { nativeLabel } from './nativeLabel';
import { clampSpot, photoSize, ZOOM_MAX, type PhotoSpot } from './photo';
import { curve, radius, screenMargin, shadow, sizes, spacing, useTheme } from './theme';

type PhotoFrameProps = PhotoSpot & { uri: string; zoomLabel: string; onChange: (spot: PhotoSpot) => void };

/** The couple's own photo in its frame: drag to place it, slide to enlarge it. It always fills the frame. */
export function PhotoFrame({ uri, x, y, zoom, zoomLabel, onChange }: PhotoFrameProps) {
  const p = useTheme();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(screen - 2 * screenMargin, 420) - 2 * spacing.md;
  const height = width * (270 / 326);
  const frame = width / height;
  const [ratio, setRatio] = useState(frame);
  const size = photoSize({ width, height }, ratio);
  const spot = clampSpot({ x, y, zoom }, ratio, frame);

  const px = useSharedValue(spot.x);
  const py = useSharedValue(spot.y);
  const pz = useSharedValue(spot.zoom);
  useEffect(() => {
    px.set(spot.x);
    py.set(spot.y);
    pz.set(spot.zoom);
  }, [px, py, pz, spot.x, spot.y, spot.zoom]);

  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; });
  const place = useMemo(() => {
    const commit = (s: PhotoSpot) => latest.current(s);
    const from = { x: spot.x, y: spot.y, zoom: spot.zoom };
    const moved = (dx: number, dy: number) => {
      'worklet';
      const wide = size.width * from.zoom, high = size.height * from.zoom;
      return clampSpot({ x: from.x - dx / wide, y: from.y - dy / high, zoom: from.zoom }, ratio, frame);
    };
    return Gesture.Pan()
      .withTestId('place-photo')
      .onUpdate((e) => {
        const s = moved(e.translationX, e.translationY);
        px.set(s.x);
        py.set(s.y);
      })
      .onEnd((e) => {
        scheduleOnRN(commit, moved(e.translationX, e.translationY));
      });
  }, [frame, px, py, ratio, size.height, size.width, spot.x, spot.y, spot.zoom]);

  const { width: w, height: h } = size;
  const photo = useAnimatedStyle(() => ({
    transform: [
      { translateX: (0.5 - px.get()) * w * pz.get() },
      { translateY: (0.5 - py.get()) * h * pz.get() },
      { scale: pz.get() },
    ],
  }));

  return (
    <View style={styles.all}>
      <View style={[styles.card, { backgroundColor: p.surface, boxShadow: shadow(p) }]}>
        <GestureDetector gesture={place}>
          <View style={[styles.frame, { width, height, backgroundColor: p.field }]}>
            <Animated.View style={[{ position: 'absolute', width: w, height: h, left: (width - w) / 2, top: (height - h) / 2 }, photo]}>
              <Image source={{ uri }} contentFit="cover" style={StyleSheet.absoluteFill}
                onLoad={(e) => setRatio(e.source.width / e.source.height || frame)} />
            </Animated.View>
          </View>
        </GestureDetector>
      </View>
      <View style={styles.zoom}>
        <Host style={styles.slider} seedColor={p.ink}>
          <Slider modifiers={nativeLabel(zoomLabel)} value={spot.zoom} min={1} max={ZOOM_MAX} onValueChange={(z) => onChange(clampSpot({ ...spot, zoom: z }, ratio, frame))} />
        </Host>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: spacing.xl, alignItems: 'center' },
  card: { borderRadius: 24, ...curve, padding: spacing.md, paddingBottom: 18, transform: [{ rotate: '-1.4deg' }] },
  frame: { borderRadius: radius.small, ...curve, overflow: 'hidden' },
  zoom: { alignSelf: 'stretch', minHeight: sizes.tap, justifyContent: 'center' },
  slider: { height: sizes.tap },
});
