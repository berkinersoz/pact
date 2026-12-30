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

/** The answer for each outcome a SQL function can refuse with. */
const REFUSALS: Partial<Record<ErrorCode, [status: number, message: string]>> = {
  invalid_input: [400, 'That change is not possible.'],
  not_found: [404, 'Not found.'],
  not_in_couple: [403, 'You are not in a couple yet.'],
  own_invite: [409, 'That is your own invite. Send it to your partner.'],
  already_in_couple: [409, 'You are already in a couple.'],
  invite_used: [410, 'That invite has already been used.'],
  invite_expired: [410, 'That invite has expired.'],
  couple_full: [409, 'That couple already has two members.'],
  not_your_habit: [403, 'That is not yours to change.'],
  not_sealed: [409, 'You both need to seal this habit first.'],
  limit_exceeded: [400, 'You can have up to 3 habits at a time.'],
  date_out_of_range: [400, 'You cannot check in on that date.'],
  week_finalized: [409, 'This week is final.'],
  settle_not_open: [409, 'Settle-up is not open yet.'],
  favour_not_active: [409, 'That favour is no longer on the menu.'],
  partner_missing: [409, 'Your partner needs to join first.'],
  changed: [409, 'This has changed since you opened it. Take another look.'],
  dream_exists: [409, 'You already have a Dream on the way.'],
};

/** Throws the ApiError for a SQL function's outcome. */
export function refuse(outcome: string): never {
  const known = REFUSALS[outcome as ErrorCode];
  if (!known) throw new Error(`unexpected outcome: ${outcome}`);
  throw new ApiError(outcome as ErrorCode, ...known);
}
