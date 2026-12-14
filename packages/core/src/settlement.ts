export type HabitTally = { target: number; count: number };

export type SettlementInput = {
  members: [string, string];
  habits: Record<string, HabitTally[]>;
  forfeitItemId: Record<string, string>;
  rescues: { id: string; rescuerId: string; rescuedId: string }[];
  openDebts: { id: string; owedBy: string; owedTo: string }[];
};

export type Outcome = 'delivered' | 'rescued' | 'owes';

export type SettlementResult = {
  results: Record<string, { outcome: Outcome; forfeitItemId: string | null }>;
  rescueOutcomes: Record<string, 'applied' | 'unneeded' | 'void'>;
  debtsCreated: { owedBy: string; owedTo: string; rescueId: string }[];
  debtsRepaid: { debtId: string; rescueId: string }[];
  stamp: boolean;
};

export function computeWeekResults(input: SettlementInput): SettlementResult {
  const delivered: Record<string, boolean> = {};
  const outcome: Record<string, Outcome> = {};
  for (const u of input.members) {
    const ok = (input.habits[u] ?? []).every((h) => h.count >= h.target);
    delivered[u] = ok;
    outcome[u] = ok ? 'delivered' : 'owes';
  }

  const rescueOutcomes: SettlementResult['rescueOutcomes'] = {};
  const debtsCreated: SettlementResult['debtsCreated'] = [];
  const debtsRepaid: SettlementResult['debtsRepaid'] = [];
  const usedDebts = new Set<string>();

  for (const r of input.rescues) {
    if (delivered[r.rescuedId]) {
      rescueOutcomes[r.id] = 'unneeded';
      continue;
    }
    if (!delivered[r.rescuerId]) {
      rescueOutcomes[r.id] = 'void';
      continue;
    }
    rescueOutcomes[r.id] = 'applied';
    outcome[r.rescuedId] = 'rescued';
    const debt = input.openDebts.find(
      (d) => !usedDebts.has(d.id) && d.owedBy === r.rescuerId && d.owedTo === r.rescuedId,
    );
    if (debt) {
      usedDebts.add(debt.id);
      debtsRepaid.push({ debtId: debt.id, rescueId: r.id });
    } else {
      debtsCreated.push({ owedBy: r.rescuedId, owedTo: r.rescuerId, rescueId: r.id });
    }
  }

  const results: SettlementResult['results'] = {};
  for (const u of input.members) {
    const o = outcome[u] ?? 'owes';
    results[u] = { outcome: o, forfeitItemId: o === 'owes' ? (input.forfeitItemId[u] ?? null) : null };
  }

  return {
    results,
    rescueOutcomes,
    debtsCreated,
    debtsRepaid,
    stamp: input.members.every((u) => delivered[u]),
  };
}
