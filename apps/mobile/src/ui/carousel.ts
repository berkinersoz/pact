import { screenMargin } from './theme';

// Where the habit seals stand and where the scroll stops, as plain numbers.

export const SEAL = 286;
export const GAP = 12;

/** 286, or less on narrow phones so that 24 points or more of the next seal still show. */
export const sealSize = (width: number) => Math.min(SEAL, width - 2 * screenMargin - 44);

export const contentWidth = (count: number, width: number, seal = sealSize(width), gap = GAP, margin = screenMargin) =>
  2 * margin + count * seal + (count - 1) * gap;

/** The scroll offset for each habit: the first at the left margin, the last at the right one, the others centred. */
export function carouselStops(count: number, width: number, seal = sealSize(width), gap = GAP, margin = screenMargin): number[] {
  const last = Math.max(0, contentWidth(count, width, seal, gap, margin) - width);
  return Array.from({ length: count }, (_, i) => {
    if (i === 0) return 0;
    if (i === count - 1) return last;
    const centred = margin + i * (seal + gap) + seal / 2 - width / 2;
    return Math.min(last, Math.max(0, centred));
  });
}

/** The habit whose stop is closest to `x`. */
export function nearestStop(stops: number[], x: number): number {
  return stops.reduce((best, stop, i) => (Math.abs(stop - x) < Math.abs(stops[best]! - x) ? i : best), 0);
}

/** A seal can't grow, so its words don't either. Above this text size the screen starts with the list. */
const LARGEST = 1.2;

/** Whether a habit's words fit in its seal. If not, the screen starts with the list of rows. */
export const sealsFit = (window: { width: number; fontScale: number }) => window.width >= 360 && window.fontScale <= LARGEST;
