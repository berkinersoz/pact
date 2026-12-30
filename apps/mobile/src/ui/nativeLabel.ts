import type { SliderProps } from '@expo/ui';

/** The spoken name of a system control. iOS and Android each have their own file; elsewhere there is none. */
export const nativeLabel = (_label: string): SliderProps['modifiers'] => undefined;
