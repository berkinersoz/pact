import { Text as RNText, type TextProps } from 'react-native';
import { type, useTheme, type Palette } from './theme';

export type Tone = 'ink' | 'muted' | 'onDark' | 'onFill' | 'onInk' | 'danger';
const colour: Record<Tone, keyof Palette> = {
  ink: 'ink', muted: 'muted', onDark: 'onNight', onFill: 'onFill', onInk: 'onInk', danger: 'danger',
};

/** Titles are large already. Beyond this a word like "Notifications" would break in two. */
const TITLES = 1.6;

/** The only way to show text. It grows with the phone's text size, so nothing around it may have a fixed height. */
export function Text({ variant, tone = 'ink', style, ...rest }: TextProps & { variant: keyof typeof type; tone?: Tone }) {
  const p = useTheme();
  return <RNText maxFontSizeMultiplier={variant === 'display' || variant === 'hero' ? TITLES : undefined} {...rest} style={[type[variant], { color: p[colour[tone]] }, style]} />;
}
