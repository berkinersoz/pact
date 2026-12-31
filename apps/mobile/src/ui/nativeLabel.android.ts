import { semantics } from '@expo/ui/jetpack-compose/modifiers';

/** The spoken name of a system control. */
export const nativeLabel = (label: string) => [semantics({ contentDescription: label })];
