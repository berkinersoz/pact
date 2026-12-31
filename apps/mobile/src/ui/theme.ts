import { useColorScheme, type TextStyle } from 'react-native';

// Every colour, size and duration of the design (design.md section 2). Components read them from here;
// screens don't set their own.

export const light = {
  bg: '#F9F6F1',
  surface: '#FFFFFF',
  /** Round icon buttons, switch tracks, segmented controls. */
  field: '#E9E5DF',
  line: '#E6E1DA',
  /** Text and primary buttons. Turns light in dark mode; use `night` for screens that are always dark. */
  ink: '#222222',
  onInk: '#FFFFFF',
  muted: '#6E6964',
  /** You are always amber, your partner is always violet. */
  you: '#FFB04A',
  youSoft: '#FFDDA6',
  partner: '#C452F0',
  partnerSoft: '#EBCBF8',
  /** Text and faces on `you`, `partner` and the amber fill. */
  onFill: '#222222',
  plum: '#4B3C5E',
  /** Sealed and done screens, dark in both modes. */
  night: '#222222',
  darkButton: '#3A3A3A',
  /** Text on `night`, `darkButton` and `plum`. */
  onNight: '#FFFFFF',
  /** Only for deleting and leaving. */
  danger: '#B3261E',
  scrim: 'rgba(34,34,34,0.45)',
  /** On `night`: the fine dots, and the part of a ring still to do. */
  nightDots: 'rgba(255,255,255,0.085)',
  ringOff: '#4A4A4A',
  /** A button on `you` or its gradient; its text is `onFill`. */
  onAmber: 'rgba(255,255,255,0.55)',
  /** Dots and outlines of things not reached yet. Decoration only: never text. */
  faint: '#CFC8BE',
  /** The half of a past day that nobody sealed. Its number is `onFill`. */
  dayEmpty: '#EDE6DA',
  /** The soft edge under a white seal. */
  sealShade: 'rgba(60,45,25,0.04)',
};

export type Palette = typeof light;

export const dark: Palette = {
  ...light,
  bg: '#181614',
  surface: '#2B2825',
  field: '#3D3934',
  line: '#403B36',
  ink: '#F5F0E8',
  onInk: '#222222',
  muted: '#B5ACA1',
  youSoft: '#4D3B1E',
  partnerSoft: '#4A3155',
  plum: '#271F3D',
  danger: '#FF8A80',
  faint: '#5C554D',
  dayEmpty: '#9A9186',
  sealShade: 'transparent',
};

/** The colours for the phone's current mode. Re-renders when the mode changes. */
export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

type Gradient = { angle: number; stops: readonly { offset: number; color: string }[] };

/** `angle` as in CSS: 180 runs top to bottom, 90 left to right. The same in both modes. */
export const gradients = {
  youFill: { angle: 180, stops: [{ offset: 0, color: '#FFCC80' }, { offset: 1, color: '#FFA235' }] },
  promise: {
    angle: 90,
    stops: [{ offset: 0, color: '#FFA735' }, { offset: 0.55, color: '#F08C6E' }, { offset: 1, color: '#C452F0' }],
  },
} as const satisfies Record<string, Gradient>;

type TextPair = { text: keyof Palette; on: keyof Palette; min: 4.5 | 3 };

/** The text and background pairs that may be used. `min: 3` is only for faces and text of 24 and up. */
export const textPairs: readonly TextPair[] = [
  { text: 'ink', on: 'bg', min: 4.5 },
  { text: 'ink', on: 'surface', min: 4.5 },
  { text: 'ink', on: 'field', min: 4.5 },
  { text: 'ink', on: 'youSoft', min: 4.5 },
  { text: 'ink', on: 'partnerSoft', min: 4.5 },
  { text: 'muted', on: 'bg', min: 4.5 },
  { text: 'muted', on: 'surface', min: 4.5 },
  { text: 'onInk', on: 'ink', min: 4.5 },
  { text: 'onFill', on: 'you', min: 4.5 },
  { text: 'onFill', on: 'partner', min: 3 },
  { text: 'onFill', on: 'dayEmpty', min: 4.5 },
  { text: 'onNight', on: 'night', min: 4.5 },
  { text: 'onNight', on: 'darkButton', min: 4.5 },
  { text: 'onNight', on: 'plum', min: 4.5 },
  { text: 'danger', on: 'bg', min: 4.5 },
  { text: 'danger', on: 'surface', min: 4.5 },
  { text: 'danger', on: 'field', min: 4.5 },
];

// Each weight is its own font file, so styles name the file and never set fontWeight.
const serif = (fontSize: number, lineHeight: number, fontFamily = 'Newsreader_300Light') =>
  ({ fontFamily, fontSize, lineHeight, letterSpacing: -fontSize / 100 });
const sans = (fontSize: number, lineHeight: number, fontFamily = 'Inter_400Regular') =>
  ({ fontFamily, fontSize, lineHeight });

export const type = {
  hero: serif(52, 54),
  display: serif(36, 41),
  sentence: serif(30, 38),
  heading: serif(26, 32),
  item: serif(20, 26, 'Newsreader_400Regular'),
  body: sans(16, 22),
  bodyStrong: sans(16, 22, 'Inter_600SemiBold'),
  small: sans(14, 20),
  smallStrong: sans(14, 20, 'Inter_600SemiBold'),
  tab: sans(12, 14, 'Inter_600SemiBold'),
} satisfies Record<string, TextStyle>;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;
export const screenMargin = 20;

export const radius = { small: 14, pill: 22, card: 28, sheet: 36 } as const;
/** Goes with every radius except on full circles and capsules. */
export const curve = { borderCurve: 'continuous' } as const;

/** `tabBarClearance` is the space to leave at the end of every scroll above the floating tab bar. */
export const sizes = { tap: 44, button: 54, tabBar: 66, tabBarClearance: 110 } as const;

/** A card's `boxShadow`. In dark mode the card's colour alone sets it apart. */
export function shadow(p: Palette): string {
  return p === dark ? 'none' : '0 8px 20px rgba(60,45,25,0.13)';
}

/** Milliseconds, and `holdSlop`: how far a finger may move sideways before a hold is cancelled. */
export const motion = { hold: 900, wipe: 450, seal: 450, swipe: 350, holdSlop: 10 } as const;
