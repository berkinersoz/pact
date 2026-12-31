import { localDate } from '@pact/core';
import { copy } from './copy';
import { sayMonth } from './dates';
import type { CoupleData } from './queries';

/** Since when you two play together: 'today', or the month the second of you joined. Null while alone. */
export function togetherSince({ couple, members, partner }: CoupleData, today: string): string | null {
  if (!partner) return null;
  const joined = Math.max(...members.map((m) => Date.parse(m.created_at)));
  const day = localDate(new Date(joined), couple.timezone);
  return day === today ? copy.us.sinceToday : sayMonth(day, today);
}

/** You were left, and didn't leave: your place is older than the couple it now belongs to. */
export function wasLeft({ couple, members, partner }: CoupleData): boolean {
  return !partner && members.some((m) => Date.parse(m.created_at) < Date.parse(couple.created_at));
}
