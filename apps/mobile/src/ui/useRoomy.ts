import { useWindowDimensions } from 'react-native';

/** Whether two cards fit side by side. On a narrow phone or with large text they stand above each other. */
export function useRoomy(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width >= 360 && fontScale <= 1.2;
}
