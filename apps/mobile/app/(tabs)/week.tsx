import { Text } from 'react-native';
import { copy } from '../../src/copy';
import { Screen, styles } from '../../src/ui';

// Placeholder: a later task builds the week screen (check-ins).
export default function Week() {
  return (
    <Screen>
      <Text style={styles.title}>{copy.placeholder.week}</Text>
    </Screen>
  );
}
