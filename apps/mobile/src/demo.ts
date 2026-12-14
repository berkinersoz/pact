// Demo mode (dev builds only): one-tap sign-in as the seeded demo couple. See docs/demo.md.
// Local-only demo credentials, created by `npm run demo:seed`. Off unless EXPO_PUBLIC_DEMO=1.

export const DEMO_PASSWORD = 'pact-demo-1';

export const DEMO_USERS = [
  { name: 'Alex', email: 'alex@demo.pact' },
  { name: 'Sam', email: 'sam@demo.pact' },
] as const;

export type DemoUser = (typeof DEMO_USERS)[number];

/** Read at call time (Expo inlines the literal at build time) so tests can flip it. */
export function isDemo(): boolean {
  return process.env.EXPO_PUBLIC_DEMO === '1';
}

/** The other demo partner, or null if `email` is not a demo user. */
export function demoPartnerOf(email: string | null | undefined): DemoUser | null {
  const i = DEMO_USERS.findIndex((u) => u.email === email?.toLowerCase());
  return i < 0 ? null : DEMO_USERS[1 - i]!;
}
