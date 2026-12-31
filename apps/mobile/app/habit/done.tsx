import { useLocalSearchParams } from 'expo-router';
import { HabitDone } from '../../src/screens/habitDone';

export default function HabitDoneRoute() {
  const { id, date, x, y, size } = useLocalSearchParams<{ id: string; date: string; x: string; y: string; size: string }>();
  return <HabitDone id={id} date={date} from={{ x: Number(x), y: Number(y), size: Number(size) }} />;
}
