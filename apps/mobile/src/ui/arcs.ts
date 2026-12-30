/** The ring is drawn in a square of this many units. */
export const RING_BOX = 260;
export const RING_STROKE = 7;
const CENTRE = RING_BOX / 2;
const RADIUS = 118;
/** Degrees left free at each end of an arc. */
const GAP = 3;

/** Degrees run clockwise from the top. */
export type Arc = { path: string; from: number; to: number };

const round = (n: number) => Math.round(n * 100) / 100;
const point = (degrees: number) => {
  const a = ((degrees - 90) * Math.PI) / 180;
  return `${round(CENTRE + RADIUS * Math.cos(a))} ${round(CENTRE + RADIUS * Math.sin(a))}`;
};

function arc(from: number, to: number): Arc {
  return { from, to, path: `M${point(from)}A${RADIUS} ${RADIUS} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to)}` };
}

/** One arc for each time in the week. */
export function ringArcs(target: number): Arc[] {
  const step = 360 / target;
  return Array.from({ length: target }, (_, i) => arc(i * step + GAP, (i + 1) * step - GAP));
}
