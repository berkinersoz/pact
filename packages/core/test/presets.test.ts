import { describe, expect, it } from 'vitest';
import { FAVOUR_PRESETS, MONEY_WORDS } from '../src/presets';

describe('FAVOUR_PRESETS', () => {
  it('has 30 unique short items', () => {
    expect(FAVOUR_PRESETS).toHaveLength(30);
    expect(new Set(FAVOUR_PRESETS).size).toBe(30);
    for (const p of FAVOUR_PRESETS) expect(p.length).toBeLessThanOrEqual(40);
  });
  it('contains no money or gambling words', () => {
    for (const p of FAVOUR_PRESETS) expect(p).not.toMatch(MONEY_WORDS);
  });
});
