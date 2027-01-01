import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';

/** Whether the keyboard covers the home bar. */
export function useTyping(): boolean {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const ios = process.env.EXPO_OS === 'ios';
    const subs = [
      Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setTyping(true)),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setTyping(false)),
    ];
    return () => { for (const s of subs) s.remove(); };
  }, []);
  return typing;
}
