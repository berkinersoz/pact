import { describe, expect, it } from 'vitest';
import { FAVOUR_PRESETS, bannedWords } from '../src/index.ts';

describe('bannedWords', () => {
  it.each([
    ["You're behind this week", ['behind']], ['Sam missed a day', ['missed']], ['Too LATE', ['late']],
    ['That failed', ['failed']], ['Lazy week', ['lazy']],
    ["You still haven't answered", ["still haven't"]], ['You still haven’t answered', ["still haven't"]],
    ['Bet money on it', ['bet', 'money']], ['Raise the stakes', ['stakes']], ['Gambling for $5', ['gambling', '$']],
    ['Wagers paid in cash', ['wagers', 'cash']],
  ])('%s', (text, found) => expect(bannedWords(text)).toEqual(found));

  it.each(['The latest week', 'Translate', 'By mistake', 'Better together', 'A slower week', 'One habit slips'])(
    'allows %s', (text) => expect(bannedWords(text)).toEqual([]));

  it('every preset favour passes', () => {
    for (const title of FAVOUR_PRESETS) expect(bannedWords(title), title).toEqual([]);
  });
});
