import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';
import { copy } from '../../src/copy';
import { Button, styles } from '../../src/ui';

const t = copy.today;

/** A placeholder until the real Today screen is built (design.md, task D3). */
export default function Today() {
  const router = useRouter();
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{t.title}</Text>
      <Text style={styles.body}>{t.placeholder}</Text>
      <Button title={t.favours} onPress={() => router.push('/forfeits' as never)} />
      <Button variant="link" title={t.settings} onPress={() => router.push('/settings' as never)} />
    </View>
  );
}
