import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { bannedWords } from '@pact/core';
import { copy } from '../src/copy';

/** Stand-ins for what the app passes: a name, a flag, a count, or nothing. */
const SAMPLES = ['Sam', true, false, 0, 1, 2, undefined];

/** Every list of `length` samples. */
function samples(length: number): unknown[][] {
  if (length === 0) return [[]];
  return samples(length - 1).flatMap((list) => SAMPLES.map((sample) => [...list, sample]));
}

/** Every text in `value` with its path. A function is called with all the samples, so each of its branches is read. */
function stringsIn(value: unknown, path: string): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    // Parameters with a default don't count in `length`, so always fill at least three.
    const texts = samples(Math.max(3, value.length)).flatMap((args) => {
      try {
        return [value(...args) as string];
      } catch {
        return []; // a sample of the wrong kind, such as a flag for a name
      }
    });
    if (texts.length === 0) throw new Error(`${path} can't be called with any sample: add one that fits`);
    return [...new Set(texts)].map((text) => [path, text]);
  }
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => stringsIn(v, `${path}.${k}`));
  return [];
}

test('no text in the app uses a banned word', () => {
  const found = stringsIn(copy, 'copy')
    .filter(([path]) => path !== 'copy.tagline' && path !== 'copy.favours.noMoney') // the rule itself has to name it
    .flatMap(([path, text]) => bannedWords(text).map((word) => `${path}: ${word}`));
  expect(found).toEqual([]);
});

test('the walk sees plain text, lists and text made by functions', () => {
  expect(stringsIn({ a: 'one', b: [{ c: 'two' }] }, 'x')).toEqual([['x.a', 'one'], ['x.b.0.c', 'two']]);
  expect(stringsIn((name: string) => `${name} missed`, 'x')).toContainEqual(['x', 'Sam missed']);
});

test('the walk sees every branch of a function', () => {
  const texts = (fn: unknown) => stringsIn(fn, 'x').map(([, text]) => text);
  expect(texts((kept: boolean) => (kept ? 'Kept' : 'Slipped'))).toEqual(expect.arrayContaining(['Kept', 'Slipped']));
  expect(texts((n: number) => (n === 1 ? 'One more' : `${n} more`))).toEqual(expect.arrayContaining(['One more', '2 more']));
  expect(texts((name: string, ok = true) => (ok ? name : `${name}?`))).toEqual(expect.arrayContaining(['Sam', 'Sam?']));
  expect(texts((name: string) => name.toUpperCase())).toContain('SAM');
});

// Errors are looked up by the code the API sends, and weekdays by their number.
test('every text is used somewhere', () => {
  const root = join(__dirname, '..');
  const code = ['src', 'app'].flatMap((dir) => (readdirSync(join(root, dir), { recursive: true }) as string[])
    .filter((f) => /\.tsx?$/.test(f) && f !== 'copy.ts').map((f) => readFileSync(join(root, dir, f), 'utf8'))).join('\n');
  const keys = (value: object, path: string): string[] => Object.entries(value).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${path}.${k}`) : [`${path}.${k}`]);
  const unused = keys({ ...copy, errors: {} }, 'copy').filter((path) => !new RegExp(`\\.${path.split('.').at(-1)}\\b`).test(code) && !/weekdays|parts/.test(path));
  expect(unused).toEqual([]);
});
