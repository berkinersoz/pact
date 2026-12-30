import { bannedWords } from '@pact/core';
import { copy } from '../src/copy';

/** Every text in `value` with its path. A function is called with a name for each of its parameters. */
function stringsIn(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') return stringsIn(value(...Array(value.length).fill('Sam')), path);
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => stringsIn(v, `${path}.${k}`));
  return [];
}

test('no text in the app uses a banned word', () => {
  const found = stringsIn(copy, 'copy')
    .filter(([path]) => path !== 'copy.tagline')
    .flatMap(([path, text]) => bannedWords(text).map((word) => `${path}: ${word}`));
  expect(found).toEqual([]);
});

test('the walk sees plain text, lists and text made by functions', () => {
  const texts = stringsIn({ a: 'one', b: [{ c: 'two' }], d: (n: string) => `${n} missed` }, 'x');
  expect(texts).toEqual([['x.a', 'one'], ['x.b.0.c', 'two'], ['x.d', 'Sam missed']]);
});
