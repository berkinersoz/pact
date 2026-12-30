import { Switch as NativeSwitch } from 'react-native';
import { useTheme } from './theme';

type SwitchProps = { label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean };

/** The phone's own switch, in amber. `label` is read by screen readers; the visible words stand beside it. */
export function Switch({ label, value, onChange, disabled }: SwitchProps) {
  const p = useTheme();
  return (
    <NativeSwitch accessibilityRole="switch" accessibilityLabel={label} value={value} onValueChange={onChange} disabled={disabled}
      trackColor={{ true: p.you, false: p.field }} thumbColor={p.onNight} ios_backgroundColor={p.field} />
  );
}
