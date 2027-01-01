import { useLocalSearchParams } from 'expo-router';
import { HabitAnswer } from '../../src/screens/habitAnswer';

export default function HabitAnswerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitAnswer id={id} />;
}
