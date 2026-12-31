import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useApiMutation } from './queries';

const GAP = 60_000;

/**
 * Catches the couple up with the clock when the app opens and each time it comes back: weeks open and settle,
 * habits rest, a Dream takes its step. Quiet when it fails: what is on the phone stays readable.
 */
export function useSync(coupleId: string | null): void {
  const { mutate } = useApiMutation<unknown, Record<string, never>>('sync');
  const last = useRef<{ couple: string; at: number } | null>(null);
  useEffect(() => {
    if (!coupleId) return;
    const run = () => {
      const at = Date.now();
      if (last.current?.couple === coupleId && at - last.current.at < GAP) return;
      last.current = { couple: coupleId, at };
      mutate({}, { onError: () => { last.current = null; } });
    };
    run();
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') run(); });
    return () => sub.remove();
  }, [coupleId, mutate]);
}
