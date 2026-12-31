import { Stack } from 'expo-router';
import { DreamNew } from '../../src/screens/dreamNew';

export default function DreamNewRoute() {
  return (
    <>
      {/* The steps are inside one screen, so the edge swipe would drop the whole Dream. */}
      <Stack.Screen options={{ gestureEnabled: false }} />
      <DreamNew />
    </>
  );
}
