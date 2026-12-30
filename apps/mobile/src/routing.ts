/** What the root guard needs to know; `null` while any of it is loading. */
export type EntryState = {
  session: boolean;
  inCouple: boolean;
  /** In a couple whose other seat is filled. */
  hasPartner: boolean;
  hasActiveSeason: boolean;
  /** A season existed before (earned or missed): the Dream tab shows it and offers a new one. */
  hadSeason?: boolean;
  pendingInvite: string | null;
};

/**
 * Where a user belongs: no session → sign-in; a pending invite and no partner yet (no couple, or a
 * solo couple: the backend lets a solo member join another couple) → join; no couple → onboarding;
 * no partner → invite; never had a Dream → dream/new; else the week.
 */
export function entryRoute(s: EntryState): string {
  if (!s.session) return '/sign-in';
  if (s.pendingInvite && (!s.inCouple || !s.hasPartner)) {
    return `/onboarding/join?code=${encodeURIComponent(s.pendingInvite)}`;
  }
  if (!s.inCouple) return '/onboarding';
  if (!s.hasPartner) return '/onboarding/invite';
  if (!s.hasActiveSeason && !s.hadSeason) return '/dream/new';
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
  if (root !== '(tabs)') {
    if (first !== root) return target;
    // A solo couple has no use for the create screen: send it to its invite.
    if (target === '/onboarding/invite' && (second === undefined || second === 'index')) return target;
    return null;
  }

  // Set up: anything but the entry screens.
  const onEntryScreen =
    first === undefined || first === 'index' || first === 'sign-in' || first === 'onboarding' ||
    (first === 'dream' && second === 'new' && !(s.hadSeason && !s.hasActiveSeason));
  return onEntryScreen ? target : null;
}
