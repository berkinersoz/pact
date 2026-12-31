import { screen } from '@testing-library/react-native';
import { processColor, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';

// Helpers for reading what a component drew.

export const hidden = { includeHiddenElements: true };

type Node = { type: string; props: Record<string, any>; children: (Node | string)[] };

/** Every drawn native element of one type, in order. */
export function all(type: string): Node[] {
  const out: Node[] = [];
  const walk = (n: unknown) => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    const node = n as Node;
    if (node.type === type) out.push(node);
    (node.children ?? []).forEach(walk);
  };
  walk(screen.toJSON());
  return out;
}

export const flat = (e: { props: Record<string, any> }) => StyleSheet.flatten(e.props.style) as ViewStyle & TextStyle;

/** A colour the way react-native-svg passes it on. */
export const processed = (color: string) => ({ type: 0, payload: processColor(color) });
