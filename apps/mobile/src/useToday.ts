import { localDate } from '@pact/core';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Today's date where the couple's week is kept, wherever the phone is. Follows midnight and the app coming back. */
export function useToday(timezone: string): string {
  const [today, setToday] = useState(() => localDate(new Date(), timezone));
  useEffect(() => {
    const look = () => setToday(localDate(new Date(), timezone));
    look();
    const timer = setInterval(look, 60_000);
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') look(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [timezone]);
  return today;
}
