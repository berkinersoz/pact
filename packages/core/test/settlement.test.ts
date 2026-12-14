import { describe, it, expect } from 'vitest';
import { computeWeekResults, type SettlementInput } from '../src/settlement';

const base = (over: Partial<SettlementInput> = {}): SettlementInput => ({
  members: ['A', 'B'],
  habits: { A: [{ target: 3, count: 3 }], B: [{ target: 2, count: 2 }] },
  forfeitItemId: { A: 'fA', B: 'fB' },
  rescues: [],
  openDebts: [],
  ...over,
});
const aMiss = { A: [{ target: 3, count: 2 }], B: [{ target: 2, count: 2 }] };

describe('computeWeekResults', () => {
  it('both deliver → stamp, no forfeits', () => {
    expect(computeWeekResults(base())).toEqual({
      results: {
        A: { outcome: 'delivered', forfeitItemId: null },
        B: { outcome: 'delivered', forfeitItemId: null },
      },
      rescueOutcomes: {},
      debtsCreated: [],
      debtsRepaid: [],
      stamp: true,
    });
  });

  it('one misses → owes own forfeit', () => {
    const r = computeWeekResults(base({ habits: aMiss }));
    expect(r.results).toEqual({
      A: { outcome: 'owes', forfeitItemId: 'fA' },
      B: { outcome: 'delivered', forfeitItemId: null },
    });
    expect(r.stamp).toBe(false);
    expect(r.debtsCreated).toEqual([]);
  });

  it('a habit over target does not cover another under target', () => {
    const r = computeWeekResults(
      base({ habits: { A: [{ target: 3, count: 5 }, { target: 2, count: 1 }], B: [{ target: 2, count: 2 }] } }),
    );
    expect(r.results.A).toEqual({ outcome: 'owes', forfeitItemId: 'fA' });
  });

  it('rescue cancels the forfeit and creates a debt', () => {
    const r = computeWeekResults(
      base({ habits: aMiss, rescues: [{ id: 'r1', rescuerId: 'B', rescuedId: 'A' }] }),
    );
    expect(r).toEqual({
      results: {
        A: { outcome: 'rescued', forfeitItemId: null },
        B: { outcome: 'delivered', forfeitItemId: null },
      },
      rescueOutcomes: { r1: 'applied' },
      debtsCreated: [{ owedBy: 'A', owedTo: 'B', rescueId: 'r1' }],
      debtsRepaid: [],
      stamp: false,
    });
  });

  it('rescue of someone who delivered anyway is unneeded', () => {
    const r = computeWeekResults(base({ rescues: [{ id: 'r1', rescuerId: 'B', rescuedId: 'A' }] }));
    expect(r.rescueOutcomes).toEqual({ r1: 'unneeded' });
    expect(r.debtsCreated).toEqual([]);
    expect(r.debtsRepaid).toEqual([]);
    expect(r.results.A?.outcome).toBe('delivered');
    expect(r.stamp).toBe(true);
  });

  it('rescuer who missed cannot rescue', () => {
    const r = computeWeekResults(
      base({
        habits: { A: [{ target: 3, count: 2 }], B: [{ target: 2, count: 1 }] },
        rescues: [
          { id: 'r1', rescuerId: 'B', rescuedId: 'A' },
          { id: 'r2', rescuerId: 'A', rescuedId: 'B' },
        ],
      }),
    );
    expect(r.rescueOutcomes).toEqual({ r1: 'void', r2: 'void' });
    expect(r.results).toEqual({
      A: { outcome: 'owes', forfeitItemId: 'fA' },
      B: { outcome: 'owes', forfeitItemId: 'fB' },
    });
    expect(r.debtsCreated).toEqual([]);
    expect(r.stamp).toBe(false);
  });

  it('rescue repays an existing debt instead of creating one', () => {
    const r = computeWeekResults(
      base({
        habits: aMiss,
        openDebts: [{ id: 'd1', owedBy: 'B', owedTo: 'A' }],
        rescues: [{ id: 'r1', rescuerId: 'B', rescuedId: 'A' }],
      }),
    );
    expect(r.debtsRepaid).toEqual([{ debtId: 'd1', rescueId: 'r1' }]);
    expect(r.debtsCreated).toEqual([]);
    expect(r.results.A).toEqual({ outcome: 'rescued', forfeitItemId: null });
    expect(r.rescueOutcomes).toEqual({ r1: 'applied' });
  });
});
