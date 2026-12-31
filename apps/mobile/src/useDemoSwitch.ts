import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { DEMO_PASSWORD, demoPartnerOf, isDemo } from './demo';
import { signOut } from './signOut';
import { supabase } from './supabase';

/** Dev builds with demo mode on: become the other demo partner. Null for everyone else. */
export function useDemoSwitch(email: string | null | undefined) {
  const router = useRouter();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const other = isDemo() ? demoPartnerOf(email) : null;
  if (!other) return null;
  const go = async () => {
    setBusy(true);
    setFailed(false);
    await signOut();
    const { error } = await supabase.auth.signInWithPassword({ email: other.email, password: DEMO_PASSWORD });
    client.getMutationCache().clear();
    await client.resetQueries();
    setBusy(false);
    if (error) setFailed(true);
    else router.replace('/' as never);
  };
  return { name: other.name, busy, failed, go };
}
