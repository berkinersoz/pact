import { useLocalSearchParams } from 'expo-router';
import { HabitRest } from '../../src/screens/habitRest';

export default function HabitRestRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitRest id={id} />;
}
