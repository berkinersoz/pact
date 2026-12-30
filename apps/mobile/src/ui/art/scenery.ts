import type { Palette } from '../theme';
import { farHill, nearHills, quay, sky } from './land';
import { concert, dinner, sofa } from './landmarks';
import { town, tram } from './lisbon';

// Colours of the Dream's landscape, by day and by night. Only drawings use them; text never stands on them.
const day = {
  sky0: '#FFC183', sky1: '#FFCE97', sky2: '#FFDCAE', sky3: '#FFEBCB', cloud: '.85',
  hill0: '#E3AC9C', hill1: '#B99CC2', hill2: '#7F6592', hill3: '#4B3C5E',
  quay: '#F3E3CB', river: '#97A3D6', road: '#FFEFD2', window: '#4B3A46',
};
const night: typeof day = {
  sky0: '#29234A', sky1: '#332B57', sky2: '#403565', sky3: '#514276', cloud: '.14',
  hill0: '#554472', hill1: '#463A66', hill2: '#372C54', hill3: '#271F3D',
  quay: '#6A5A78', river: '#3D4A85', road: '#D8C7A6', window: '#FFD98A',
};
export const scenery = (isDark: boolean) => (isDark ? night : day);
type Scenery = typeof day;

const posts = '<path d="M136 270v32M276 270v32" stroke="#8A4F33" stroke-width="9" stroke-linecap="round"/>';
const landmarks: Record<string, string> = { lisbon: town, concert, dinner, sofa };
export const knows = (postcard: string) => Object.hasOwn(landmarks, postcard);

const paint = (xml: string, c: Scenery) => xml.replace(/\{(\w+)\}/g, (_, name: keyof Scenery) => c[name]);

/** The whole landscape. `landmark` is a postcard's name, or null when a frame stands there. */
export function landscape(landmark: string | null, c: Scenery, p: Palette, viewBox = '0 -64 390 744'): string {
  const known = landmark !== null && knows(landmark);
  return paint(
    `<svg viewBox="${viewBox}" preserveAspectRatio="xMidYMid slice">` + sky + farHill +
      (known ? landmarks[landmark] : posts) + quay + (landmark === 'lisbon' ? tram : '') + nearHills +
      `<path d="M0 668Q100 640 200 658T390 648V680H0Z" fill="${p.bg}"/></svg>`,
    c,
  );
}

/** The strip on the Dream card, 350 by 112. */
export function cardLandscape(landmark: string | null, c: Scenery, road: string): string {
  const known = landmark !== null && knows(landmark);
  return paint(
    '<svg viewBox="0 0 350 112"><rect width="350" height="112" fill="{sky0}"/><circle cx="286" cy="46" r="92" fill="{sky1}"/>' +
      '<circle cx="286" cy="46" r="66" fill="{sky2}"/><circle cx="286" cy="46" r="42" fill="{sky3}"/>' +
      '<g fill="#FFFFFF" fill-opacity="{cloud}"><rect x="36" y="22" width="40" height="10" rx="5"/><circle cx="52" cy="21" r="8"/>' +
      '<circle cx="62" cy="23" r="6"/><rect x="176" y="14" width="28" height="8" rx="4"/><circle cx="188" cy="13" r="6"/></g>' +
      '<path d="M0 66Q70 34 150 58T350 50V112H0Z" fill="{hill0}"/>' +
      `<g transform="translate(218 -38) scale(.33)">${known ? landmarks[landmark] : posts}</g>` +
      '<path d="M0 78Q90 44 200 62T350 54V112H0Z" fill="{hill1}"/><path d="M0 92Q120 66 220 80T350 72V112H0Z" fill="{hill2}"/>' +
      '<path d="M0 106Q130 86 240 96T350 90V112H0Z" fill="{hill3}"/>' +
      `<path d="${road}" fill="none" stroke="#3A2E4B" stroke-opacity=".3" stroke-width="13" stroke-linecap="round" transform="translate(0 3)"/>` +
      `<path d="${road}" fill="none" stroke="{road}" stroke-width="12" stroke-linecap="round"/></svg>`,
    c,
  );
}

/** The frame that holds the couple's photo, in the landscape's own units. */
export const billboard = { x: 108, y: 128, width: 196, height: 150, edge: 8, paper: '#FFFFFF', back: '#FFDDA6' } as const;

/** The dashed lines printed on paper cards. */
export const perforation = (isDark: boolean) => (isDark ? '#5C554D' : '#D8CDBE');

export const tick = 'M34 51l11 11 21-23';
