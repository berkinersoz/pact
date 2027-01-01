import { useState } from 'react';

/** A field beside chips. A tapped chip empties it; words that only happen to be an idea so far stay in it. */
export function useOwnWords(value: string, ideas: string[], onChange: (words: string) => void) {
  const [typed, setTyped] = useState(false);
  return {
    field: ideas.includes(value) && !typed ? '' : value,
    type: (words: string) => { setTyped(true); onChange(words); },
    pick: (idea: string) => { setTyped(false); onChange(idea); },
  };
}
