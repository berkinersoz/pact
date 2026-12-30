import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { clampSpot, photoSize, type PhotoSpot } from './photo';

/** The part of a photo that the couple chose, filling a frame of this size. */
export function Photo({ uri, x, y, zoom, width, height }: { uri: string; width: number; height: number } & PhotoSpot) {
  const [ratio, setRatio] = useState(width / height);
  const s = clampSpot({ x, y, zoom }, ratio, width / height);
  const size = photoSize({ width, height }, ratio);
  const w = size.width * s.zoom, h = size.height * s.zoom;
  return (
    <View style={[styles.frame, { width, height }]}>
      <Image source={{ uri }} contentFit="cover" onLoad={(e) => setRatio(e.source.width / e.source.height || width / height)}
        style={{ position: 'absolute', width: w, height: h, left: width / 2 - s.x * w, top: height / 2 - s.y * h }} />
    </View>
  );
}

const styles = StyleSheet.create({ frame: { overflow: 'hidden' } });
