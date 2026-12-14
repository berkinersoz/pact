import { z } from 'zod';
import { validateSchedule } from '../../../packages/core/src/index.ts';

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const timezone = z.string().min(1).max(64).refine(isValidTimeZone, 'Unknown IANA timezone');
export const displayName = z.string().trim().min(1).max(30);
export const scheduleSchema = z
  .object({ weekday: z.number().int(), time: z.string() })
  .refine(validateSchedule, 'Settle day must be 0..6 and time HH:MM on a 15-minute step');

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');
