import { useState } from 'react';
import { askPhotoSource, choosePhoto } from './choosePhoto';
import { copy } from './copy';

/** Asks where a photo should come from and gets it. `problem` says why there is none; `denied` is the one the phone's settings can solve. */
export function usePhotoChoice(onChosen: (uri: string) => void) {
  const [failure, setFailure] = useState<'denied' | 'failed' | null>(null);
  const choose = async () => {
    setFailure(null);
    try {
      const from = await askPhotoSource();
      const got = from && (await choosePhoto(from));
      if (got === 'denied') setFailure('denied');
      else if (got && got !== 'cancelled') onChosen(got.uri);
    } catch {
      setFailure('failed');
    }
  };
  return { choose, denied: failure === 'denied', problem: failure && (failure === 'denied' ? copy.photo.denied : copy.photo.unreadable) };
}
