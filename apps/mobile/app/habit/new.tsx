import { Stack } from 'expo-router';
import { HabitNew } from '../../src/screens/habitNew';

export default function HabitNewRoute() {
  return (
    <>
      {/* The steps are inside one screen, so the edge swipe would drop the whole sentence. */}
      <Stack.Screen options={{ gestureEnabled: false }} />
      <HabitNew />
    </>
  );
}
