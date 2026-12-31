import { Stack, useLocalSearchParams } from 'expo-router';
import { HabitNew } from '../../src/screens/habitNew';

export default function HabitNewRoute() {
  const { dream } = useLocalSearchParams<{ dream?: string }>();
  return (
    <>
      {/* The steps are inside one screen, so the edge swipe would drop the whole sentence. */}
      <Stack.Screen options={{ gestureEnabled: false }} />
      <HabitNew dream={dream} />
    </>
  );
}
