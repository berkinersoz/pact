// Where the steps stand, as plain numbers.

export type Spot = { x: number; y: number };

/** The Dream's landscape is 390 by 744 and starts at y = -64. */
export const LAND = { width: 390, height: 744, top: -64 } as const;

// Evenly spaced points along the road, from the first step to the last.
const ROAD: Spot[] = (
  '62,582 69,581 76,580 85,578 94,575 100,574 109,571 116,569 124,567 133,564 140,563 150,560 157,559 164,558 ' +
  '173,556 180,555 189,554 196,553 206,551 213,550 222,547 230,545 237,543 245,541 253,538 262,536 268,535 ' +
  '276,533 285,531 293,528 301,526 308,523 316,519 322,515 327,509 330,501 330,492 328,485 325,477 319,471 ' +
  '313,466 304,462 298,460 290,458 283,457 275,455 266,454 258,453 249,452 241,450 233,449 223,448 216,447 ' +
  '207,446 201,445 192,444 184,442 175,440 169,439 160,436 153,434 143,432 136,430 128,429 121,428 112,426 ' +
  '104,423 97,420 92,413 92,404 93,398 99,390 105,385 112,382 121,379 127,378 137,376 144,376 154,374 161,374 ' +
  '168,372 176,371 185,368 192,364 197,358 201,351 203,343 204,334'
).split(' ').map((p) => {
  const [x, y] = p.split(',').map(Number) as [number, number];
  return { x, y };
});

/** The places of 4 to 12 steps along the road, evenly spread. */
export function stepSpots(steps: number): Spot[] {
  return Array.from({ length: steps }, (_, i) => ROAD[Math.round((i / (steps - 1)) * (ROAD.length - 1))]!);
}

/** The road on the small card, 350 by 112: one curve through these four points. */
export const CARD = { width: 350, height: 112 } as const;
export const CARD_ROAD = 'M-12 92C80 104 178 58 282 60';
const bend = [{ x: -12, y: 92 }, { x: 80, y: 104 }, { x: 178, y: 58 }, { x: 282, y: 60 }] as const;

export function cardSpots(steps: number): Spot[] {
  return Array.from({ length: steps }, (_, i) => {
    const t = 0.13 + (i / (steps - 1)) * 0.75;
    const u = 1 - t;
    const at = (k: 'x' | 'y') => u ** 3 * bend[0][k] + 3 * u * u * t * bend[1][k] + 3 * u * t * t * bend[2][k] + t ** 3 * bend[3][k];
    return { x: at('x'), y: at('y') };
  });
}
