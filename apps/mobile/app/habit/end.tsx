import { useLocalSearchParams } from 'expo-router';
import { HabitEnd } from '../../src/screens/habitEdit/End';

export default function HabitEndRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitEnd id={id} />;
}
