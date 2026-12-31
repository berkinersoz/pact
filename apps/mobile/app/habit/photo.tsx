import { useLocalSearchParams } from 'expo-router';
import { CheckinPhoto } from '../../src/screens/checkinPhoto';

export default function CheckinPhotoRoute() {
  const { id, date } = useLocalSearchParams<{ id: string; date: string }>();
  return <CheckinPhoto id={id} date={date} />;
}
