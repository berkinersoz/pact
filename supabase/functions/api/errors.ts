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
  | 'internal';

export class ApiError extends Error {
  constructor(
    public readonly code: ErrorCode,
    public readonly status: number,
    message?: string,
  ) {
    super(message ?? code);
    this.name = 'ApiError';
  }
}

/** Throws a 500 for an unexpected database error. */
export function dbFail(error: { message: string } | null | undefined): void {
  if (error) throw new Error(`db: ${error.message}`);
}
