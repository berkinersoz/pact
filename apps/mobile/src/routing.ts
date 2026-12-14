/** What the root guard needs to know; `null` while any of it is loading. */
export type EntryState = {
  session: boolean;
  inCouple: boolean;
  hasActiveSeason: boolean;
  pendingInvite: string | null;
};

/** Where a user belongs: no session → sign-in; no couple → onboarding; no Dream → dream/new; else the week. */
export function entryRoute(s: EntryState): string {
  if (!s.session) return '/sign-in';
  if (!s.inCouple) {
    return s.pendingInvite ? `/onboarding/join?code=${encodeURIComponent(s.pendingInvite)}` : '/onboarding';
  }
  if (!s.hasActiveSeason) return '/dream/new';
  return '/(tabs)/week';
}

/** The route group each entry stage may move around in. */
function stageRoot(route: string): string {
  return route.split(/[/?]/)[1] ?? '';
}

/**
 * Where to send the user from the current route `segments`, or null to stay.
 * The invite link route (`/i/[code]`) routes itself.
 */
export function guardRedirect(s: EntryState | null, segments: readonly string[]): string | null {
  if (!s) return null;
  const [first, second] = segments;
  if (first === 'i') return null;

  const target = entryRoute(s);
  const root = stageRoot(target);
  if (root !== '(tabs)') return first === root ? null : target;

  // Set up: anything but the entry screens.
  const onEntryScreen =
    first === undefined || first === 'index' || first === 'sign-in' || first === 'onboarding' ||
    (first === 'dream' && second === 'new');
  return onEntryScreen ? target : null;
}
