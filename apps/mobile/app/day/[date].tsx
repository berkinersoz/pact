import { useLocalSearchParams } from 'expo-router';
import { Day } from '../../src/screens/day';

export default function DayRoute() {
  const { date } = useLocalSearchParams<{ date: string }>();
  return <Day date={date} />;
}
