import { entryRoute, guardRedirect } from '../src/routing';

const signedIn = { session: true, inCouple: true, hasPartner: true, pendingInvite: null };

describe('entryRoute', () => {
  test('no session goes to sign-in', () => {
    expect(entryRoute({ ...signedIn, session: false, inCouple: false, hasPartner: false })).toBe('/sign-in');
  });
  test('no couple goes to onboarding', () => {
    expect(entryRoute({ ...signedIn, inCouple: false, hasPartner: false })).toBe('/onboarding');
  });
  test('no couple with a pending invite goes to join with the code', () => {
    expect(entryRoute({ ...signedIn, inCouple: false, hasPartner: false, pendingInvite: 'ABCDEFGH' }))
      .toBe('/onboarding/join?code=ABCDEFGH');
  });
  test('a couple without a partner goes to the invite screen', () => {
    expect(entryRoute({ ...signedIn, hasPartner: false })).toBe('/onboarding/invite');
  });
  test('a solo couple with a pending invite goes to join (the backend lets a solo member join)', () => {
    expect(entryRoute({ ...signedIn, hasPartner: false, pendingInvite: 'ABCDEFGH' }))
      .toBe('/onboarding/join?code=ABCDEFGH');
  });
  test('a couple with a partner ignores a pending invite', () => {
    expect(entryRoute({ ...signedIn, pendingInvite: 'ABCDEFGH' })).toBe('/(tabs)/today');
  });
  test('otherwise the Today tab', () => {
    expect(entryRoute(signedIn)).toBe('/(tabs)/today');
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
    expect(guardRedirect({ ...signedIn, session: false }, ['(tabs)', 'today'])).toBe('/sign-in');
  });
  test('signed out on sign-in stays', () => {
    expect(guardRedirect({ ...signedIn, session: false }, ['sign-in'])).toBeNull();
  });
  test('no couple may move around onboarding', () => {
    const s = { ...signedIn, inCouple: false, hasPartner: false };
    expect(guardRedirect(s, ['onboarding', 'join'])).toBeNull();
    expect(guardRedirect(s, ['sign-in'])).toBe('/onboarding');
  });
  test('a solo couple on the create screen is sent to the invite screen, but may stay on invite/join', () => {
    const s = { ...signedIn, hasPartner: false };
    expect(guardRedirect(s, ['onboarding'])).toBe('/onboarding/invite');
    expect(guardRedirect(s, ['onboarding', 'invite'])).toBeNull();
    expect(guardRedirect(s, ['onboarding', 'join'])).toBeNull();
    expect(guardRedirect(s, ['(tabs)', 'today'])).toBe('/onboarding/invite');
  });
  test('a ready couple leaves the entry screens for the Today tab', () => {
    expect(guardRedirect(signedIn, [])).toBe('/(tabs)/today');
    expect(guardRedirect(signedIn, ['sign-in'])).toBe('/(tabs)/today');
    expect(guardRedirect(signedIn, ['onboarding'])).toBe('/(tabs)/today');
  });
  test('a ready couple may open other screens', () => {
    expect(guardRedirect(signedIn, ['(tabs)', 'today'])).toBeNull();
    expect(guardRedirect(signedIn, ['favours'])).toBeNull();
    expect(guardRedirect(signedIn, ['settings'])).toBeNull();
  });
  test('the gallery opens in development without signing in, and never in a release build', () => {
    const out = { ...signedIn, session: false };
    expect(guardRedirect(out, ['dev', 'gallery'], true)).toBeNull();
    expect(guardRedirect({ ...signedIn, inCouple: false }, ['dev', 'sheet'], true)).toBeNull();
    expect(guardRedirect(out, ['dev', 'gallery'], false)).toBe('/sign-in');
  });
});
