/** The ready-made Dreams: a drawing, a name and a length that suits it. */
export const postcards = [
  { postcard: 'lisbon', title: 'A weekend in Lisbon', steps: 8 },
  { postcard: 'concert', title: 'Front row concert', steps: 6 },
  { postcard: 'dinner', title: 'The tasting menu', steps: 4 },
  { postcard: 'sofa', title: 'A sofa we both love', steps: 12 },
] as const;
export type ReadyDream = (typeof postcards)[number];
