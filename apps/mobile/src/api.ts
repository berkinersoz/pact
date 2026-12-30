import { copy } from './copy';
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from './supabase';

/** Actions registered in supabase/functions/api/actions/index.ts (finalizeDue is scheduler-only). */
export type ActionName =
  | 'createCouple'
  | 'createInvite'
  | 'acceptInvite'
  | 'setSettleSchedule'
  | 'approveForfeit'
  | 'proposeForfeit'
  | 'vetoForfeit'
  | 'startSeason'
  | 'saveDraft'
  | 'signPact'
  | 'checkIn'
  | 'undoCheckIn'
  | 'react'
  | 'rescue'
  | 'confirmSettle'
  | 'serveForfeit'
  | 'deleteAccount';

/** Server codes (supabase/functions/api/errors.ts) plus 'network' for client-side fetch failures. */
export type ErrorCode =
  | 'unauthenticated'
  | 'invalid_input'
  | 'not_in_couple'
  | 'already_in_couple'
  | 'couple_full'
  | 'invite_expired'
  | 'invite_used'
  | 'own_invite'
  | 'not_found'
  | 'premium_required'
  | 'limit_exceeded'
  | 'forfeit_not_active'
  | 'pact_locked'
  | 'partner_missing'
  | 'target_too_high'
  | 'date_out_of_range'
  | 'no_active_season'
  | 'week_finalized'
  | 'not_your_habit'
  | 'rescue_not_allowed'
  | 'settle_not_open'
  | 'internal'
  | 'network';

export class ApiFailure extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiFailure';
  }
}

type Envelope<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string };

/** Calls the `api` Edge Function as the signed-in user. Resolves `data`; throws ApiFailure. */
export async function api<T = unknown>(action: ActionName, params: object = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ApiFailure('unauthenticated', copy.errors.unauthenticated);

  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/api`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ ...params, action }),
    });
  } catch {
    throw new ApiFailure('network', copy.errors.network);
  }

  let body: Envelope<T>;
  try {
    body = (await res.json()) as Envelope<T>;
  } catch {
    throw new ApiFailure('internal', copy.errors.internal, res.status);
  }
  if (body && body.ok === true) return body.data;
  if (body && body.ok === false && typeof body.code === 'string') {
    throw new ApiFailure(body.code, body.message ?? body.code, res.status);
  }
  throw new ApiFailure('internal', copy.errors.internal, res.status);
}
