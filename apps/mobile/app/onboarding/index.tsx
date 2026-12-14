import { Text } from 'react-native';
import { copy } from '../../src/copy';
import { Screen, styles } from '../../src/ui';

// Placeholder: Task 14 builds onboarding (create couple, invite partner).
export default function Onboarding() {
  return (
    <Screen>
      <Text style={styles.title}>{copy.placeholder.onboarding}</Text>
    </Screen>
  );
}
