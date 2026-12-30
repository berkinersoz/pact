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
  | 'limit_exceeded'
  | 'favour_not_active'
  | 'partner_missing'
  | 'date_out_of_range'
  | 'week_finalized'
  | 'not_your_habit'
  | 'settle_not_open'
  | 'changed'
  | 'not_sealed'
  | 'dream_exists'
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
