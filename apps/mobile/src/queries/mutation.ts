import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { api, type ActionName, type ApiFailure } from '../api';
import { invalidates, queryKeys } from './keys';

/** What is on screen is no longer what the two of you have. With a favour, or without one, tells who is here: `invalid_input`. */
const outdated: ReadonlySet<string> = new Set(['changed', 'not_found', 'dream_exists', 'partner_missing', 'not_in_couple', 'invalid_input']);

/** Calls `api(action, params)`, then invalidates the action's keys. */
export function useApiMutation<TResult = unknown, TParams extends object = Record<string, unknown>>(action: ActionName) {
  const client = useQueryClient();
  const refresh = (more: readonly QueryKey[] = []) => Promise.all([...invalidates[action], ...more].map((queryKey) => client.invalidateQueries({ queryKey })));
  return useMutation<TResult, ApiFailure, TParams>({
    mutationFn: (params) => api<TResult>(action, params),
    onSuccess: () => refresh(),
    // Your partner was faster, or has left.
    onError: (e) => { if (outdated.has(e.code)) void refresh([queryKeys.me, queryKeys.couple]); },
  });
}
