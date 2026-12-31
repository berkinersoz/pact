// The jar, copied from the D-Jar board: 236 by 245, seen through the box "40 16 270 280".

export const JAR = { width: 236, height: 245, box: '40 16 270 280', left: 40, top: 16, scale: 236 / 270 } as const;
export const body = 'M92 62C62 78 52 100 52 128V236Q52 282 98 282H252Q298 282 298 236V128C298 100 288 78 258 62Z';
export const glint = 'M74 128V206';
export const heart = 'M175 56c-15-9-13-21-6-21 3 0 6 3 6 5 0-2 3-5 6-5 7 0 9 12-6 21Z';
export const sparkles = 'M262 108l4 10 10 4-10 4-4 10-4-10-10-4 10-4ZM92 120l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z';

/** Outline is also the lid of the jar still to do. */
export const glass = {
  light: { todo: '#F3EEF8', done: '#FFF6E3', outline: '#222222', glint: 1, shelf: ['#D9A273', '#B57A4B'] },
  dark: { todo: '#3A3347', done: '#453822', outline: '#A59B90', glint: 0.3, shelf: ['#7A5638', '#5C3F28'] },
} as const;

/** Where things lie in the jar, bottom first: the middle of each, and its turn in degrees. */
export const notes = [[120, 244, -9], [228, 240, 7], [172, 184, -4], [118, 176, 8], [234, 176, -7], [176, 124, 5]] as const;
export const medals = [[102, 246, -12], [166, 250, 8], [236, 244, -6], [134, 196, 14], [204, 196, -10], [168, 146, 6]] as const;
