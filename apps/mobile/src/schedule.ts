export const WEEKDAYS = [
  { name: 'Sunday', short: 'Sun' },
  { name: 'Monday', short: 'Mon' },
  { name: 'Tuesday', short: 'Tue' },
  { name: 'Wednesday', short: 'Wed' },
  { name: 'Thursday', short: 'Thu' },
  { name: 'Friday', short: 'Fri' },
  { name: 'Saturday', short: 'Sat' },
] as const; // index = weekday, 0 = Sunday

export const MINUTES = [0, 15, 30, 45] as const;

export type TimeParts = { hour12: number; minute: number; pm: boolean };

/** 'HH:MM' or Postgres 'HH:MM:SS' → 12-hour parts. */
export function toParts(time: string): TimeParts {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return { hour12: h % 12 === 0 ? 12 : h % 12, minute: m, pm: h >= 12 };
}

/** 12-hour parts → 'HH:MM' (24-hour), the format the API stores. */
export function fromParts(hour12: number, minute: number, pm: boolean): string {
  const h = (hour12 % 12) + (pm ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** '18:00' → '6:00 PM'. */
export function formatTime12(time: string): string {
  const { hour12, minute, pm } = toParts(time);
  return `${hour12}:${String(minute).padStart(2, '0')} ${pm ? 'PM' : 'AM'}`;
}
