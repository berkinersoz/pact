import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type ActionName, type ApiFailure } from '../api';
import { invalidates } from './keys';

/** Calls `api(action, params)`, then invalidates the action's keys. */
export function useApiMutation<TResult = unknown, TParams extends object = Record<string, unknown>>(action: ActionName) {
  const client = useQueryClient();
  const refresh = () => Promise.all(invalidates[action].map((queryKey) => client.invalidateQueries({ queryKey })));
  return useMutation<TResult, ApiFailure, TParams>({
    mutationFn: (params) => api<TResult>(action, params),
    onSuccess: refresh,
    // Your partner was faster: what is on screen is no longer what the two of you have.
    onError: (e) => { if (e.code === 'changed' || e.code === 'not_found') void refresh(); },
  });
}
