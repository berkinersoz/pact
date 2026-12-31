import Svg, { Circle, Path } from 'react-native-svg';
import { unread } from './Seal';

// The boards' own line icons, in a box of 24.
const paths = {
  plus: ['M12 5v14M5 12h14'],
  minus: ['M5 12h14'],
  undo: ['M8 5L4 9l4 4', 'M4 9h10a5 5 0 0 1 0 10h-3'],
  close: ['M6 6l12 12M18 6L6 18'],
  back: ['M15 5l-7 7 7 7'],
  next: ['M9 5l7 7-7 7'],
  down: ['M6 9l6 6 6-6'],
  check: ['M5 12.5l5 5 9-11'],
  camera: ['M4 8h3.5L9 5.5h6L16.5 8H20v11H4z'],
  collapse: ['M7 4l5 5 5-5M7 20l5-5 5 5'],
  expand: ['M7 9l5-5 5 5M7 15l5 5 5-5'],
  today: ['M4 11l8-7 8 7v9H4z'],
  dream: ['M3 19L10 7l4 6 2-3 5 9z'],
  jar: ['M7 4h10M8 4v3c-2 1-3 2.5-3 5v5a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-5c0-2.5-1-4-3-5V4'],
  us: [],
} as const satisfies Record<string, readonly string[]>;
const circles: Partial<Record<IconName, { cx: number; cy: number; r: number }[]>> = {
  camera: [{ cx: 12, cy: 13, r: 3.4 }],
  us: [{ cx: 8.5, cy: 12, r: 5 }, { cx: 15.5, cy: 12, r: 5 }],
};

export type IconName = keyof typeof paths;

/** A line icon. Never the only label: the button around it carries the words. */
export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2.2}
      strokeLinecap="round" strokeLinejoin="round" {...unread}>
      {paths[name].map((d) => <Path key={d} d={d} stroke={color} />)}
      {circles[name]?.map((c) => <Circle key={c.cx} {...c} stroke={color} />)}
    </Svg>
  );
}
