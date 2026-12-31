import { Alert } from 'react-native';
import { copy } from './copy';

/** The phone's own question before something that can't be undone. */
export function confirm({ title, line, action, onConfirm }: { title: string; line?: string; action: string; onConfirm: () => void }): void {
  if (process.env.EXPO_OS === 'web') {
    // React Native's Alert does nothing in a browser.
    if (globalThis.confirm([title, line].filter(Boolean).join('\n'))) onConfirm();
    return;
  }
  Alert.alert(title, line, [{ text: copy.keep, style: 'cancel' }, { text: action, style: 'destructive', onPress: onConfirm }]);
}
