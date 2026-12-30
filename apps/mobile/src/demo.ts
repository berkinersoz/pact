// Demo mode (dev builds only): one-tap sign-in as the seeded demo couple. See docs/demo.md.
// Local-only demo credentials, created by `npm run demo:seed`. Off unless a dev build (__DEV__) with EXPO_PUBLIC_DEMO=1.

// Gated on __DEV__ so the literals are dead-code-eliminated from release bundles.
export const DEMO_PASSWORD: string = __DEV__ ? 'pact-demo-1' : '';

export type DemoUser = { name: string; email: string };

export const DEMO_USERS: readonly DemoUser[] = __DEV__
  ? [
      { name: 'Alex', email: 'alex@demo.pact' },
      { name: 'Sam', email: 'sam@demo.pact' },
    ]
  : [];

/**
 * Dev builds only: `__DEV__` is a literal false in release bundles, so the minifier drops every
 * branch behind `isDemo()`. Read at call time so tests can flip both inputs.
 */
export function isDemo(): boolean {
  return __DEV__ && process.env.EXPO_PUBLIC_DEMO === '1';
}

/** The other demo partner, or null if `email` is not a demo user. */
export function demoPartnerOf(email: string | null | undefined): DemoUser | null {
  const i = DEMO_USERS.findIndex((u) => u.email === email?.toLowerCase());
  return i < 0 ? null : (DEMO_USERS[1 - i] ?? null);
}
