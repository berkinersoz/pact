import { Tabs } from 'expo-router';
import { copy } from '../../src/copy';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="today" options={{ title: copy.tabs.today }} />
    </Tabs>
  );
}
