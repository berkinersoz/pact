import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

/** A fresh QueryClient (no retries, no caching between tests) around `children`. */
export function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const c = client ?? new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return <QueryClientProvider client={c}>{children}</QueryClientProvider>;
}
