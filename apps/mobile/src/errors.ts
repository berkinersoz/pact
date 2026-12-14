import { ApiFailure } from './api';
import { copy } from './copy';

/** User-facing text for any error from api(): known codes map to copy, the rest to a generic message. */
export function errorMessage(e: unknown): string {
  if (e instanceof ApiFailure) {
    const known = (copy.errors as Record<string, unknown>)[e.code];
    if (typeof known === 'string') return known;
  }
  return copy.errors.internal;
}
