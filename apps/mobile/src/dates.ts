import { weekEnd } from '@pact/core';

/** The city in a time zone's name: 'America/New_York' is 'New York'. */
export function cityOf(timezone: string): string {
  return (timezone.split('/').pop() ?? timezone).replaceAll('_', ' ');
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (date: string) => date.split('-').map(Number) as [number, number, number];
/** The year, when it isn't this one. */
const yearOf = (date: string, today: string) => (date.slice(0, 4) === today.slice(0, 4) ? '' : `, ${date.slice(0, 4)}`);
const short = (date: string) => { const [, m, d] = parts(date); return `${months[m - 1]} ${d}`; };

/** 'Feb'. */
export const sayShortMonth = (date: string) => months[parts(date)[1] - 1]!;

/** 'Feb 7', or 'Feb 7, 2027' when that isn't this year. */
export function sayDay(date: string, today: string): string {
  return short(date) + yearOf(date, today);
}

const long = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 'December 13'. */
export function sayLongDay(date: string, today: string): string {
  const [, m, d] = parts(date);
  return `${long[m - 1]} ${d}${yearOf(date, today)}`;
}
/** 'October', for something that began then. */
export function sayMonth(date: string, today: string): string {
  return long[parts(date)[1] - 1] + yearOf(date, today).replace(',', '');
}

/** 'Dec 21 to 27', 'Dec 28 to Jan 3'. */
export function sayWeek(weekStart: string, today: string): string {
  const end = weekEnd(weekStart);
  return `${short(weekStart)} to ${weekStart.slice(0, 7) === end.slice(0, 7) ? parts(end)[2] : short(end)}${yearOf(weekStart, today)}`;
}
