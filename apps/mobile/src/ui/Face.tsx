import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { unread } from './Seal';
import { SEAL_BOX, SEAL_PATH } from './seal';
import { useTheme } from './theme';

export type Mood = 'smile' | 'big' | 'wink';
type FaceProps = { who: 'you' | 'partner'; mood?: Mood };

/** A character's drawing in a 100 by 100 box, for use inside a larger Svg. You smile; your partner's smile is open. */
export function FaceShape({ who, mood = who === 'you' ? 'smile' : 'big' }: FaceProps) {
  const p = useTheme();
  const line = { fill: 'none', stroke: p.onFill, strokeWidth: 3.4, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <G>
      <Path d={SEAL_PATH} fill={p[who]} />
      <Ellipse cx={37} cy={45} rx={3.6} ry={4.8} fill={p.onFill} />
      {mood === 'wink'
        ? <Path testID="eye-wink" d="M59 45Q63 41 67 45" {...line} />
        : <Ellipse cx={63} cy={45} rx={3.6} ry={4.8} fill={p.onFill} />}
      {mood === 'big'
        ? <Path testID="mouth-big" d="M38 56Q50 76 62 56Z" {...line} fill={p.onFill} />
        : <Path testID="mouth-smile" d="M40 58Q50 67 60 58" {...line} />}
    </G>
  );
}

/** A character. The name beside it, or the button around it, is what screen readers read. */
export function Face({ size, ...face }: FaceProps & { size: 30 | 42 | 76 | 100 | 136 }) {
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${SEAL_BOX} ${SEAL_BOX}`} {...unread}>
      <FaceShape {...face} />
    </Svg>
  );
}
