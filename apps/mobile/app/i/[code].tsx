import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useSession } from '../../src/auth';
import { copy } from '../../src/copy';
import { normalizeInviteCode, savePendingInvite } from '../../src/invite';
import { queryKeys } from '../../src/queries';
import { Loading } from '../../src/ui/Loading';

/** https://pact.app/i/<code> and pact://i/<code>: keep the code, then sign in or go to join. */
export default function InviteLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, loading } = useSession();
  const router = useRouter();
  const client = useQueryClient();

  useEffect(() => {
    if (loading) return;
    const clean = normalizeInviteCode(String(code ?? ''));
    let cancelled = false;
    (async () => {
      if (clean) {
        await savePendingInvite(clean);
        await client.invalidateQueries({ queryKey: queryKeys.pendingInvite });
      }
      if (cancelled) return;
      if (!session) router.replace('/sign-in');
      else router.replace(clean ? `/onboarding/join?code=${encodeURIComponent(clean)}` : '/');
    })();
    return () => {
      cancelled = true;
    };
  }, [code, session, loading, router, client]);

  return <Loading label={copy.invite.opening} />;
}
