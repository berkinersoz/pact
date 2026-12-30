import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { invalidates } from '../src/queries';

test('joining a couple refreshes everything that belongs to it', () => {
  const keys = invalidates.acceptInvite.map((k) => k[0]);
  expect(keys).toEqual(expect.arrayContaining(['me', 'couple', 'favours', 'invite']));
});

test('changing the favour menu refreshes it', () => {
  for (const action of ['approveFavour', 'proposeFavour', 'removeFavour'] as const) {
    expect(invalidates[action]).toContainEqual(['favours']);
  }
});

/** The keys of `actions` in the API's registry, read as text: the app may not import from supabase/. */
function serverActions(): string[] {
  const source = readFileSync(join(__dirname, '../../../supabase/functions/api/actions/index.ts'), 'utf8');
  const body = source.slice(source.indexOf('export const actions'));
  return [...body.slice(body.indexOf('{') + 1, body.indexOf('} as')).matchAll(/^\s+(\w+),$/gm)].map((m) => m[1]!);
}

test('the app knows every action of the API and what each one changes', () => {
  expect(serverActions().length).toBeGreaterThan(20);
  expect(Object.keys(invalidates).sort()).toEqual(serverActions().sort());
});

test('anything that can start a habit or settle a week refreshes habits and weeks', () => {
  for (const action of ['sync', 'sealHabit', 'confirmWeek', 'acceptInvite', 'leaveCouple'] as const) {
    expect(invalidates[action]).toEqual(expect.arrayContaining([['habits'], ['weeks']]));
  }
});
