import { describe, expect, it } from 'vitest';
import { FORFEIT_PRESETS } from '../src/presets';

describe('FORFEIT_PRESETS', () => {
  it('has 30 unique short items', () => {
    expect(FORFEIT_PRESETS).toHaveLength(30);
    expect(new Set(FORFEIT_PRESETS).size).toBe(30);
    for (const p of FORFEIT_PRESETS) expect(p.length).toBeLessThanOrEqual(40);
  });
  it('contains no money or gambling words', () => {
    for (const p of FORFEIT_PRESETS) expect(p).not.toMatch(/\$|money|gambl|wager|cash|pay you/i);
  });
});
