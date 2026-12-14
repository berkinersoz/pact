import { Text } from 'react-native';
import { copy } from '../../src/copy';
import { Screen, styles } from '../../src/ui';

// Placeholder: Task 14 builds the join screen (reads ?code=, calls acceptInvite,
// then clearPendingInvite()).
export default function Join() {
  return (
    <Screen>
      <Text style={styles.title}>{copy.placeholder.join}</Text>
    </Screen>
  );
}
