import { QueryClient, QueryClientProvider, focusManager, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSession } from '../src/auth';
import { copy } from '../src/copy';
import { useCouple, useMe, usePendingInvite } from '../src/queries';
import { guardRedirect, type EntryState } from '../src/routing';
import { Button, styles } from '../src/ui';
import { useAppFonts } from '../src/ui/fonts';
import { useTheme } from '../src/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Refetch stale queries when the app returns to the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
}

export default function RootLayout() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }));
  const fontsReady = useAppFonts();
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={client}>
        <StatusBar style="auto" />
        <Gate fontsReady={fontsReady} />
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

/** Redirects to where the user belongs: sign-in → onboarding → Today. */
function Gate({ fontsReady }: { fontsReady: boolean }) {
  const theme = useTheme();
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
  const couple = useCouple();
  const pending = usePendingInvite();
  const inCouple = !!me.data?.member;

  let state: EntryState | null = null;
  if (!loading) {
    if (!session) {
      state = { session: false, inCouple: false, hasPartner: false, pendingInvite: null };
    } else if (
      // me.data must be this session's user, not rows cached before a sign-in.
      me.isSuccess && me.data?.userId === userId && pending.isSuccess && (!inCouple || couple.isSuccess)
    ) {
      state = { session: true, inCouple, hasPartner: !!couple.data?.partner, pendingInvite: pending.data ?? null };
    }
  }

  const failed = !!session && (me.isError || couple.isError || pending.isError);
  const ready = !!state || failed || (!loading && !session);

  const segments = useSegments();
  const router = useRouter();
  const target = guardRedirect(state, segments);
  useEffect(() => {
    if (ready && fontsReady) SplashScreen.hideAsync().catch(() => {});
  }, [ready, fontsReady]);
  // The colour behind every screen, seen while one replaces another.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);
  useEffect(() => {
    if (target) router.replace(target as never);
  }, [target, router]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
      {failed && (
        <View style={[StyleSheet.absoluteFill, styles.screen, styles.center]}>
          <Text style={styles.body}>{copy.errors.loadFailed}</Text>
          <Button
            title={copy.errors.retry}
            onPress={() => {
              me.refetch();
              couple.refetch();
              pending.refetch();
            }}
          />
        </View>
      )}
    </>
  );
}
