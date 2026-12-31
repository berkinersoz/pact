/** What the root guard needs to know; `null` while any of it is loading. */
export type EntryState = {
  session: boolean;
  inCouple: boolean;
  /** In a couple whose other seat is filled. */
  hasPartner: boolean;
  /** "You are in this together" has been shown on this phone. Only matters with a partner. */
  pairedSeen: boolean;
  pendingInvite: string | null;
};

const TODAY = '/(tabs)/today';

/**
 * Where a user belongs: no session → sign-in; a saved invite and no partner yet (the backend lets someone
 * alone join another couple) → join; no couple → onboarding; a partner who has just joined → paired; else Today.
 */
export function entryRoute(s: EntryState): string {
  if (!s.session) return '/sign-in';
  if (s.pendingInvite && !s.hasPartner) return `/onboarding/join?code=${encodeURIComponent(s.pendingInvite)}`;
  if (!s.inCouple) return '/onboarding';
  if (s.hasPartner && !s.pairedSeen) return '/onboarding/paired';
  return TODAY;
}

/**
 * Where to send the user from the current route `segments`, or null to stay.
 * The invite link route (`/i/[code]`) routes itself.
 */
export function guardRedirect(s: EntryState | null, segments: readonly string[], development = __DEV__): string | null {
  if (!s) return null;
  const first = segments[0] ?? 'index';
  if (first === 'i') return null;
  // The component gallery needs no account. Its own layout closes it in a release build.
  if (first === 'dev' && development) return null;

  const target = entryRoute(s);
  if (!s.session) return first === 'sign-in' ? null : target;

  const onboarding = first === 'onboarding' ? (segments[1] ?? 'index') : null;
  if (!s.inCouple) return onboarding === 'index' || onboarding === 'join' ? null : target;
  if (!s.hasPartner) {
    if (onboarding === 'join') return null;
    if (s.pendingInvite) return target;
    if (onboarding === 'index') return '/onboarding/invite'; // the couple has just been made
    if (onboarding === 'invite') return null;
  } else if (!s.pairedSeen) {
    return onboarding === 'paired' ? null : target;
  } else if (onboarding === 'paired') {
    return null; // its buttons lead on, one of them past Today
  }
  return onboarding !== null || first === 'index' || first === 'sign-in' ? target : null;
}
