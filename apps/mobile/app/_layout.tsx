import { QueryClient, QueryClientProvider, focusManager, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSession } from '../src/auth';
import { clearPendingInvite } from '../src/invite';
import { queryKeys, useCouple, useMe, usePairedSeen, usePendingInvite } from '../src/queries';
import { guardRedirect, type EntryState } from '../src/routing';
import { useAppFonts } from '../src/ui/fonts';
import { LoadFailed } from '../src/ui/LoadFailed';
import { radius, useTheme } from '../src/ui/theme';

/** Short tasks over a tab, in the system's own sheet. */
const sheet = { presentation: 'formSheet', sheetGrabberVisible: true, sheetAllowedDetents: [0.65, 1], sheetCornerRadius: radius.sheet } satisfies ComponentProps<typeof Stack.Screen>['options'];

/** The amber grows over the tab and its bar, so nothing may cover them first. */
const over = { presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } satisfies ComponentProps<typeof Stack.Screen>['options'];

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

/** Redirects to where the user belongs: sign-in → onboarding → the tabs. */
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
  const hasPartner = !!couple.data?.partner;
  const seen = usePairedSeen(hasPartner ? couple.data!.couple.id : null);

  let state: EntryState | null = null;
  if (!loading) {
    if (!session) {
      state = { session: false, inCouple: false, hasPartner: false, pairedSeen: false, pendingInvite: null };
    } else if (
      // me.data must be this session's user, not rows cached before a sign-in.
      // What was read once stays good when a later refresh fails.
      me.data?.userId === userId && pending.data !== undefined && (!inCouple || couple.data !== undefined) &&
      (!hasPartner || seen.data !== undefined)
    ) {
      state = { session: true, inCouple, hasPartner, pairedSeen: seen.data ?? false, pendingInvite: pending.data ?? null };
    }
  }

  const failed = !!session && !state && (me.isError || couple.isError || pending.isError);
  const ready = !!state || failed || (!loading && !session);

  const segments = useSegments();
  const router = useRouter();
  const target = guardRedirect(state, segments);
  // With a partner an invite has no use left. Kept, it would open the join page the day one of you leaves.
  const unneeded = !!state?.hasPartner && state.pendingInvite !== null;
  useEffect(() => {
    if (unneeded) clearPendingInvite().then(() => client.invalidateQueries({ queryKey: queryKeys.pendingInvite })).catch(() => {});
  }, [unneeded, client]);
  useEffect(() => {
    if (ready && fontsReady) SplashScreen.hideAsync().catch(() => {});
  }, [ready, fontsReady]);
  // The colour behind every screen, seen while one replaces another.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);
  useEffect(() => {
    if (!target) return;
    // Someone who left or signed out must not be able to swipe back into what was open.
    if (router.canDismiss()) router.dismissAll();
    router.replace(target as never);
  }, [target, router]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}>
        {['dream/list', 'dream/counting', 'favours', 'day/[date]', 'habit/rest', 'habit/end', 'settings/leave', 'settings/delete'].map((name) => <Stack.Screen key={name} name={name} options={sheet} />)}
        <Stack.Screen name="habit/done" options={over} />
      </Stack>
      {failed && (
        <View style={StyleSheet.absoluteFill}>
          <LoadFailed onRetry={() => { void me.refetch(); void couple.refetch(); void pending.refetch(); }} />
        </View>
      )}
    </>
  );
}
