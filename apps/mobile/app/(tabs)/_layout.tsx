import { NativeTabs } from 'expo-router/native-tabs';
import { copy } from '../../src/copy';
import { useCouple } from '../../src/queries';
import { useTheme } from '../../src/ui/theme';
import { useFollow } from '../../src/useFollow';
import { useSync } from '../../src/useSync';

const tabs = [
  { name: 'today', icon: require('../../assets/images/tabs/today.png') },
  { name: 'dream', icon: require('../../assets/images/tabs/dream.png') },
  { name: 'jar', icon: require('../../assets/images/tabs/jar.png') },
  { name: 'us', icon: require('../../assets/images/tabs/us.png') },
] as const;

/** The phone's own tab bar: Liquid Glass on iOS 26, the usual bar elsewhere. Screens leave room for it themselves. */
export default function TabsLayout() {
  const p = useTheme();
  useSync(useCouple().data?.couple.id ?? null);
  useFollow();
  return (
    <NativeTabs tintColor={p.ink} iconColor={{ default: p.muted, selected: p.ink }}>
      {tabs.map(({ name, icon }) => (
        <NativeTabs.Trigger key={name} name={name} disableAutomaticContentInsets contentStyle={{ backgroundColor: p.bg }}>
          <NativeTabs.Trigger.Icon src={icon} renderingMode="template" />
          <NativeTabs.Trigger.Label>{copy.tabs[name]}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
