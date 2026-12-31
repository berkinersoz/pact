import { useLocalSearchParams } from 'expo-router';
import { HabitDetail } from '../../src/screens/habitDetail';

export default function HabitDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitDetail id={id} />;
}
