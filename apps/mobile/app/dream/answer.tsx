import { useLocalSearchParams } from 'expo-router';
import { DreamAnswer } from '../../src/screens/dreamAnswer';

export default function DreamAnswerRoute() {
  const { changed } = useLocalSearchParams<{ changed?: string }>();
  return <DreamAnswer changed={changed === '1'} />;
}
