import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

const clients = new Set<QueryClient>();

/** A fresh QueryClient (no retries, no caching between tests; no clean-up timer that would keep jest open) around `children`. */
export function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const c = client ?? new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  clients.add(c);
  return <GestureHandlerRootView><QueryClientProvider client={c}>{children}</QueryClientProvider></GestureHandlerRootView>;
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Query/mutation observers notify React from a zero-delay timer, and mutations settle after the test's
 * last assertion. Call this in `afterEach`: it waits (inside act) until every client from Providers has
 * no mutation or fetch in flight, so the final update lands in act() instead of after the test.
 */
export async function flushQueryUpdates() {
  await act(async () => {
    for (let i = 0; i < 50; i++) {
      await tick();
      const busy = [...clients].some((c) => c.isMutating() > 0 || c.isFetching() > 0);
      if (!busy) break;
    }
    await tick();
  });
}
