import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useSession } from '../../src/auth';
import { copy } from '../../src/copy';
import { normalizeInviteCode, savePendingInvite } from '../../src/invite';
import { Loading } from '../../src/ui';

/** https://pact.app/i/<code> and pact://i/<code>: keep the code, then sign in or go to join. */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const clean = normalizeInviteCode(String(code ?? ''));
    let cancelled = false;
    (async () => {
      if (clean) await savePendingInvite(clean);
      if (cancelled) return;
      if (!session) router.replace('/sign-in');
      else router.replace(clean ? `/onboarding/join?code=${encodeURIComponent(clean)}` : '/');
    })();
    return () => {
      cancelled = true;
    };
  }, [code, session, loading, router]);

  return <Loading label={copy.invite.opening} />;
}
