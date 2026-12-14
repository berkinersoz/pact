import { QueryClient, QueryClientProvider, focusManager, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../src/auth';
import { copy } from '../src/copy';
import { useCouple, useMe, usePendingInvite, useSeason } from '../src/queries';
import { guardRedirect, type EntryState } from '../src/routing';
import { Button, styles } from '../src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Refetch stale queries when the app returns to the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
}

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }));
  return (
    <QueryClientProvider client={client}>
      <StatusBar style="auto" />
      <Gate />
    </QueryClientProvider>
  );
}

/** Redirects to where the user belongs: sign-in → onboarding → dream/new → week. */
function Gate() {
  const { session, loading } = useSession();
  const client = useQueryClient();
  const userId = session?.user.id ?? null;

  // Cached rows belong to one user: reset (and refetch) them when the user changes.
  const lastUser = useRef<string | null>(userId);
  useEffect(() => {
    if (lastUser.current !== userId) {
      lastUser.current = userId;
      client.getMutationCache().clear();
      client.resetQueries();
    }
  }, [userId, client]);

  const me = useMe();
  const season = useSeason();
  const couple = useCouple();
  const pending = usePendingInvite();
  const inCouple = !!me.data?.member;

  let state: EntryState | null = null;
  if (!loading) {
    if (!session) {
      state = { session: false, inCouple: false, hasPartner: false, hasActiveSeason: false, pendingInvite: null };
    } else if (
      // me.data must be this session's user, not rows cached before a sign-in.
      me.isSuccess && me.data?.userId === userId && pending.isSuccess && (!inCouple || (season.isSuccess && couple.isSuccess))
    ) {
      state = { session: true, inCouple, hasPartner: !!couple.data?.partner, hasActiveSeason: season.data?.status === 'active', hadSeason: !!season.data, pendingInvite: pending.data ?? null };
    }
  }

  const failed = !!session && (me.isError || season.isError || couple.isError || pending.isError);
  const ready = !!state || failed || (!loading && !session);

  const segments = useSegments();
  const router = useRouter();
  const target = guardRedirect(state, segments);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  useEffect(() => {
    if (target) router.replace(target as never);
  }, [target, router]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false }} />
      {failed && (
        <View style={[StyleSheet.absoluteFill, styles.screen, styles.center]}>
          <Text style={styles.body}>{copy.errors.loadFailed}</Text>
          <Button
            title={copy.errors.retry}
            onPress={() => {
              me.refetch();
              season.refetch();
              couple.refetch();
              pending.refetch();
            }}
          />
        </View>
      )}
    </>
  );
}
