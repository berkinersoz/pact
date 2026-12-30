import { accessibilityLabel } from '@expo/ui/swift-ui/modifiers';

/** The spoken name of a system control. */
export const nativeLabel = (label: string) => [accessibilityLabel(label)];
