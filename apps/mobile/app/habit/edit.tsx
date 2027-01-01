import { useLocalSearchParams } from 'expo-router';
import { HabitEdit } from '../../src/screens/habitEdit';

export default function HabitEditRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitEdit id={id} />;
}
