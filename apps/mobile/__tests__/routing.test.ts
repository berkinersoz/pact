import { entryRoute, guardRedirect } from '../src/routing';

const signedIn = { session: true, inCouple: true, hasActiveSeason: true, pendingInvite: null };

describe('entryRoute', () => {
  test('no session goes to sign-in', () => {
    expect(entryRoute({ ...signedIn, session: false, inCouple: false, hasActiveSeason: false })).toBe('/sign-in');
  });
  test('no couple goes to onboarding', () => {
    expect(entryRoute({ ...signedIn, inCouple: false, hasActiveSeason: false })).toBe('/onboarding');
  });
  test('no couple with a pending invite goes to join with the code', () => {
    expect(entryRoute({ ...signedIn, inCouple: false, hasActiveSeason: false, pendingInvite: 'ABCDEFGH' }))
      .toBe('/onboarding/join?code=ABCDEFGH');
  });
  test('no active season goes to dream/new', () => {
    expect(entryRoute({ ...signedIn, hasActiveSeason: false })).toBe('/dream/new');
  });
  test('otherwise the week tab', () => {
    expect(entryRoute(signedIn)).toBe('/(tabs)/week');
  });
});

describe('guardRedirect', () => {
  test('waits while loading', () => {
    expect(guardRedirect(null, [])).toBeNull();
  });
  test('the invite link route is never redirected', () => {
    expect(guardRedirect({ ...signedIn, session: false }, ['i', '[code]'])).toBeNull();
  });
  test('signed out on a protected screen goes to sign-in', () => {
    expect(guardRedirect({ ...signedIn, session: false }, ['(tabs)', 'week'])).toBe('/sign-in');
  });
  test('signed out on sign-in stays', () => {
    expect(guardRedirect({ ...signedIn, session: false }, ['sign-in'])).toBeNull();
  });
  test('no couple may move around onboarding', () => {
    const s = { ...signedIn, inCouple: false, hasActiveSeason: false };
    expect(guardRedirect(s, ['onboarding', 'join'])).toBeNull();
    expect(guardRedirect(s, ['sign-in'])).toBe('/onboarding');
  });
  test('no season is sent to dream/new', () => {
    expect(guardRedirect({ ...signedIn, hasActiveSeason: false }, ['(tabs)', 'week'])).toBe('/dream/new');
    expect(guardRedirect({ ...signedIn, hasActiveSeason: false }, ['dream', 'new'])).toBeNull();
  });
  test('a ready couple leaves the entry screens for the week tab', () => {
    expect(guardRedirect(signedIn, [])).toBe('/(tabs)/week');
    expect(guardRedirect(signedIn, ['sign-in'])).toBe('/(tabs)/week');
    expect(guardRedirect(signedIn, ['onboarding'])).toBe('/(tabs)/week');
    expect(guardRedirect(signedIn, ['dream', 'new'])).toBe('/(tabs)/week');
  });
  test('a ready couple may open other screens', () => {
    expect(guardRedirect(signedIn, ['(tabs)', 'week'])).toBeNull();
    expect(guardRedirect(signedIn, ['pact', 'edit'])).toBeNull();
  });
});
