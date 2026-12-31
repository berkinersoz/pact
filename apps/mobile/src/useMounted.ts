import { useEffect, useRef } from 'react';

/** False once the screen is gone, so that work ending later doesn't move the person somewhere. */
export function useMounted() {
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  return mounted;
}
