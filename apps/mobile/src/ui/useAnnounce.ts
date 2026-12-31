import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/** Speaks a message when it appears. Android does it for live regions; iOS has none, so it is told to. */
export function useAnnounce(message: string) {
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
