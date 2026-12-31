import { useLocalSearchParams } from 'expo-router';
import { DreamEdit } from '../../src/screens/dreamEdit';

export default function DreamEditRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DreamEdit dreamId={id} />;
}
