import { SvgXml } from 'react-native-svg';
import { Seal, unread } from '../Seal';
import { favours } from './favours';

const words: [RegExp, string][] = [
  [/breakfast|pancake/i, 'breakfast'],
  [/dinner|cook|lunch|supper/i, 'dinner'],
  [/\b(coffee|tea|cocoa)\b/i, 'mug'],
  [/\bbath\b/i, 'bath'],
  [/\b(note|letter|poem)\b/i, 'letter'],
];

/** The picture that fits a favour's words, or a plain seal. */
export const artFor = (text: string): string => words.find(([w]) => w.test(text))?.[1] ?? 'seal';

const known = (art: string) => (Object.hasOwn(favours, art) ? favours[art] : undefined);

/** The paper colour behind a picture, the same in both modes. */
export const tintOf = (art: string) => known(art)?.tint ?? '#FFDDA6';

export function FavourArt({ art, size }: { art: string; size: number }) {
  const picture = known(art);
  if (!picture) return <Seal size={size} fill="you" />;
  return <SvgXml testID="art" xml={`<svg viewBox="0 0 100 100">${picture.xml}</svg>`} width={size} height={size} {...unread} />;
}
