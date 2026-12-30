import { invalidates } from '../src/queries';

test('joining a couple refreshes everything that belongs to it', () => {
  const keys = invalidates.acceptInvite.map((k) => k[0]);
  expect(keys).toEqual(expect.arrayContaining(['me', 'couple', 'forfeits', 'invite']));
});

test('changing the favour menu refreshes it', () => {
  for (const action of ['approveForfeit', 'proposeForfeit', 'vetoForfeit'] as const) {
    expect(invalidates[action]).toContainEqual(['forfeits']);
  }
});
