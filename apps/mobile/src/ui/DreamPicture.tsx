import { View } from 'react-native';
import { billboard, knows } from './art/scenery';
import { Photo } from './Photo';
import type { PhotoSpot } from './photo';
import { Seal } from './Seal';
import { curve } from './theme';

export type Picture = { kind: 'postcard'; postcard: string } | ({ kind: 'photo'; uri: string } & PhotoSpot);

/** A photo's part in the frame it was placed in, small. */
export const THUMB = { width: 104, height: 104 * (270 / 326) };

/** The postcard drawn into the landscape itself, or null when the picture stands in a frame. */
export const landmarkOf = (p: Picture) => (p.kind === 'postcard' && knows(p.postcard) ? p.postcard : null);

/** The frame across the river: the couple's photo, or a plain seal for a postcard this version doesn't know. */
export function Billboard({ picture, scale }: { picture: Picture; scale: number }) {
  const { width, height, edge, paper, back } = billboard;
  const inner = { width: (width - 2 * edge) * scale, height: (height - 2 * edge) * scale };
  return (
    <View testID="billboard" style={{
      width: width * scale, height: height * scale, padding: edge * scale, borderRadius: 10 * scale, ...curve,
      backgroundColor: paper, transform: [{ rotate: '-2deg' }],
    }}>
      {picture.kind === 'photo' ? (
        <Photo {...picture} {...inner} />
      ) : (
        <View testID="unknown-picture" style={{ ...inner, backgroundColor: back, alignItems: 'center', justifyContent: 'center' }}>
          <Seal size={inner.height * 0.6} fill="you" />
        </View>
      )}
    </View>
  );
}
