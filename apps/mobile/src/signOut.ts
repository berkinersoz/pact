import { supabase } from './supabase';

/** Signs out of this phone only. That works without a connection, and leaves the person's other devices alone. */
export async function signOut(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
}
