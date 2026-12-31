import { Fragment } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { unread, useSvgId } from './Seal';
import { Text } from './Text';
import { gradients, type } from './theme';

/** Plain words, or a blank to fill in. Spaces between parts belong to the plain words. */
export type SentencePart = { text: string } | { id: string; value: string; placeholder: string };

type SentenceProps = {
  parts: SentencePart[];
  /** The blank being filled in. */
  active?: string;
  size?: 'sentence' | 'heading';
  /** Without it the sentence can only be read. */
  onPart?: (id: string) => void;
};

/** One word on the page. `from` and `to` say which share of its blank it covers, for the underline. */
type Word = { text: string; part: number; first: boolean; space: boolean; from: number; to: number };

const said = (p: SentencePart) => ('text' in p ? p.text : p.value || p.placeholder);

/** Words grouped so that a comma or full stop stays on the line of the word before it. */
function chunks(parts: SentencePart[]): Word[][] {
  const out: Word[][] = [];
  let glued = false;
  parts.forEach((p, part) => {
    const text = said(p);
    const words = [...text.matchAll(/(\s*)(\S+)(\s*)/g)];
    words.forEach((m, i) => {
      const start = m.index + m[1]!.length;
      const word = {
        text: m[2]!, part, first: i === 0, space: m[3] !== '' || i < words.length - 1,
        from: start / text.length, to: (start + m[2]!.length) / text.length,
      };
      if (glued && m[1] === '') out.at(-1)!.push(word);
      else {
        // A space at the start of this part belongs behind the word before it.
        if (m[1] !== '' && out.length > 0) out.at(-1)!.at(-1)!.space = true;
        out.push([word]);
      }
      glued = !word.space;
    });
  });
  return out;
}

/** The fill-in sentence: quiet words, with blanks underlined in the colours of a promise. */
export function Sentence({ parts, active, size = 'sentence', onPart }: SentenceProps) {
  const gap = type[size].fontSize * 0.24;
  const last = (w: Word, all: Word[][]) => !all.flat().some((o) => o.part === w.part && o.from > w.from);
  const all = chunks(parts);
  return (
    <View style={styles.row} accessible={!onPart} accessibilityLabel={onPart ? undefined : parts.map(said).join('')}>
      {all.map((chunk, c) => (
        <View key={c} testID="chunk" style={styles.chunk}>
          {chunk.map((w, i) => {
            const p = parts[w.part]!;
            if ('text' in p) {
              return (
                <Text key={i} variant={size} tone="muted" accessible={w.first} accessibilityLabel={w.first ? p.text.trim() : undefined}
                  {...(w.first ? {} : unread)} style={w.space && { marginRight: gap }}>{w.text}</Text>
              );
            }
            const inside = w.space && !last(w, all);
            const word = (
              <Fragment>
                <Text variant={size} tone={p.value === '' && p.id === active ? 'muted' : 'ink'} style={inside && { paddingRight: gap }}>{w.text}</Text>
                <Underline from={w.from} to={w.to} />
              </Fragment>
            );
            const outside = w.space && !inside && { marginRight: gap };
            if (!onPart) return <View key={i} style={outside}>{word}</View>;
            return (
              <Pressable key={i} onPress={() => onPart(p.id)} hitSlop={{ top: 4, bottom: 4 }} style={outside} accessible={w.first}
                accessibilityRole="button" accessibilityLabel={said(p)} accessibilityState={{ selected: p.id === active }} {...(w.first ? {} : unread)}>
                {word}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);

/** The `promise` gradient's colour at a share of its width. */
function promiseAt(t: number): string {
  const stops = gradients.promise.stops;
  const i = Math.max(1, stops.findIndex((s) => s.offset >= t));
  const a = stops[i - 1]!, b = stops[i]!;
  const k = (t - a.offset) / (b.offset - a.offset);
  return `rgb(${[0, 1, 2].map((c) => Math.round(channel(a.color, c) + (channel(b.color, c) - channel(a.color, c)) * k)).join(',')})`;
}

/** This word's piece of the line under the whole blank. */
function Underline({ from, to }: { from: number; to: number }) {
  const id = useSvgId('promise');
  return (
    <Svg width="100%" height={1.5} style={styles.line} {...unread}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset={0} stopColor={promiseAt(from)} />
          <Stop offset={1} stopColor={promiseAt(to)} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={1.5} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline' },
  chunk: { flexDirection: 'row', flexShrink: 1 },
  line: { position: 'absolute', left: 0, right: 0, bottom: 1 },
});
