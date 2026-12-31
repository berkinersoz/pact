import { entryRoute, guardRedirect, type EntryState } from '../src/routing';

const paired: EntryState = { session: true, inCouple: true, hasPartner: true, pairedSeen: true, pendingInvite: null };
const signedOut: EntryState = { ...paired, session: false, inCouple: false, hasPartner: false };
const noCouple: EntryState = { ...paired, inCouple: false, hasPartner: false };
const alone: EntryState = { ...paired, hasPartner: false, pairedSeen: false };
const justPaired: EntryState = { ...paired, pairedSeen: false };
const code = 'ABCDEFGH';
const TODAY = '/(tabs)/today';
const JOIN = `/onboarding/join?code=${code}`;

test.each<[string, EntryState, string]>([
  ['signed out', signedOut, '/sign-in'],
  ['no couple', noCouple, '/onboarding'],
  ['no couple, with a saved invite', { ...noCouple, pendingInvite: code }, JOIN],
  ['alone in a couple', alone, TODAY],
  ['alone, with a saved invite', { ...alone, pendingInvite: code }, JOIN],
  ['a partner has just joined', justPaired, '/onboarding/paired'],
  ['paired', paired, TODAY],
  ['paired, with a saved invite that no longer matters', { ...paired, pendingInvite: code }, TODAY],
])('%s belongs in the right place', (_, state, route) => expect(entryRoute(state)).toBe(route));

/** Where each kind of person is sent from a route, or null to stay. */
test.each<[string, EntryState | null, string[], string | null]>([
  ['loading waits', null, [], null],
  ['an invite link routes itself', signedOut, ['i', '[code]'], null],
  ['signed out leaves the tabs', signedOut, ['(tabs)', 'today'], '/sign-in'],
  ['signed out stays on sign-in', signedOut, ['sign-in'], null],
  ['no couple leaves sign-in', noCouple, ['sign-in'], '/onboarding'],
  ['no couple stays on about you', noCouple, ['onboarding'], null],
  ['no couple may join', noCouple, ['onboarding', 'join'], null],
  ['no couple has nothing to invite to', noCouple, ['onboarding', 'invite'], '/onboarding'],
  ['no couple leaves the tabs', noCouple, ['(tabs)', 'us'], '/onboarding'],
  ['a new couple goes on to its invite', alone, ['onboarding'], '/onboarding/invite'],
  ['alone may invite', alone, ['onboarding', 'invite'], null],
  ['alone may join', alone, ['onboarding', 'join'], null],
  ['alone may use the tabs', alone, ['(tabs)', 'today'], null],
  ['alone may open settings', alone, ['settings', 'account'], null],
  ['alone opens the app on Today', alone, [], TODAY],
  ['left behind while the paired screen was open', alone, ['onboarding', 'paired'], TODAY],
  ['a saved invite opens join from the tabs', { ...alone, pendingInvite: code }, ['(tabs)', 'today'], JOIN],
  ['a saved invite stays on join', { ...alone, pendingInvite: code }, ['onboarding', 'join'], null],
  ['the partner joins while you are inviting', justPaired, ['onboarding', 'invite'], '/onboarding/paired'],
  ['the partner joins while you are in the tabs', justPaired, ['(tabs)', 'jar'], '/onboarding/paired'],
  ['the paired screen stays', justPaired, ['onboarding', 'paired'], null],
  ['the paired screen leaves by itself once seen', paired, ['onboarding', 'paired'], null],
  ['paired leaves the entry screens', paired, ['onboarding', 'invite'], TODAY],
  ['paired leaves sign-in', paired, ['sign-in'], TODAY],
  ['paired opens the app on Today', paired, ['index'], TODAY],
  ['paired may be anywhere else', paired, ['favours'], null],
])('%s', (_, state, segments, to) => expect(guardRedirect(state, segments)).toBe(to));

test('the gallery opens in development without signing in, and never in a release build', () => {
  expect(guardRedirect(signedOut, ['dev', 'gallery'], true)).toBeNull();
  expect(guardRedirect(noCouple, ['dev', 'sheet'], true)).toBeNull();
  expect(guardRedirect(signedOut, ['dev', 'gallery'], false)).toBe('/sign-in');
});
