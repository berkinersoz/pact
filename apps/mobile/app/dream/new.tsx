import { Text } from 'react-native';
import { copy } from '../../src/copy';
import { Screen, styles } from '../../src/ui';

// Placeholder: a later task builds the Dream setup screen (startSeason).
export default function NewDream() {
  return (
    <Screen>
      <Text style={styles.title}>{copy.placeholder.dreamNew}</Text>
    </Screen>
  );
}
