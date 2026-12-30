import { useState } from 'react';
import { cubicBezier, useReducedMotion } from 'react-native-reanimated';

const easeOut = cubicBezier(0.23, 1, 0.32, 1);

/** Press feedback: the control shrinks a little under the finger, or only fades with Reduce Motion. */
export function usePress() {
  const [pressed, setPressed] = useState(false);
  const still = useReducedMotion();
  return {
    onPressIn: () => setPressed(true),
    onPressOut: () => setPressed(false),
    style: {
      opacity: pressed && still ? 0.7 : 1,
      transform: [{ scale: pressed && !still ? 0.97 : 1 }],
      transitionProperty: ['transform', 'opacity'] as ('transform' | 'opacity')[],
      transitionDuration: 120,
      transitionTimingFunction: easeOut,
    },
  };
}
