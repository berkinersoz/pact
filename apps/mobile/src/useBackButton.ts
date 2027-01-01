import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

/** Android's back button goes one step back inside a screen, instead of dropping everything. With null it leaves the screen. */
export function useBackButton(back: (() => void) | null) {
  const latest = useRef(back);
  useEffect(() => { latest.current = back; });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      latest.current?.();
      return latest.current !== null;
    });
    return () => sub.remove();
  }, []);
}
