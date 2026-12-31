import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, type ActionName, type ApiFailure } from '../api';
import { invalidates } from './keys';

/** Calls `api(action, params)`, then invalidates the action's keys. */
export function useApiMutation<TResult = unknown, TParams extends object = Record<string, unknown>>(action: ActionName) {
  const client = useQueryClient();
  return useMutation<TResult, ApiFailure, TParams>({
    mutationFn: (params) => api<TResult>(action, params),
    onSuccess: () => Promise.all(invalidates[action].map((queryKey) => client.invalidateQueries({ queryKey }))),
  });
}
