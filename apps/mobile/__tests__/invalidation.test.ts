import { invalidates } from '../src/queries';

const need = ['pact', 'results', 'season'];
test.each(['confirmSettle', 'serveForfeit'] as const)('%s invalidates results, pact (history/stamps) and season', (a) => {
  const keys = invalidates[a].map((k) => k[0]);
  for (const k of need) expect(keys).toContain(k);
});
