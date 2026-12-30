import { z } from 'zod';
import { DREAM_NAME_MAX, MONEY_WORDS, STEPS_MAX, STEPS_MIN, TEXT_MAX, validateSchedule, validTarget, validText } from '../../../packages/core/src/index.ts';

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

/** 'HH:MM', any minute. */
export const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:MM');

/** Trimmed text of 1..max characters. */
export const text = (max: number = TEXT_MAX) =>
  z.string().trim().refine((s) => validText(s, max), `Must be 1 to ${max} characters`);

export const favourTitle = text().refine((s) => !MONEY_WORDS.test(s), 'Favours are never about money.');
export const favourChoice = z.union([z.strictObject({ id: z.uuid() }), z.strictObject({ title: favourTitle })]);

export const weeklyTarget = z.number().refine(validTarget, 'Choose 1 to 7 times a week.');

export const dreamName = text(DREAM_NAME_MAX);
export const dreamSteps = z.number().int().min(STEPS_MIN).max(STEPS_MAX);
export const pictureSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('postcard'), postcard: z.string().regex(/^[a-z0-9-]{1,40}$/, 'Unknown postcard') }),
  z.strictObject({
    kind: z.literal('photo'),
    path: z.string().min(1).max(300),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
    zoom: z.number().min(1).max(4),
  }),
]);
