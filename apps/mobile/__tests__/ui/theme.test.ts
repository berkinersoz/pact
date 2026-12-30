import * as RN from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { SEAL_BOX, SEAL_PATH } from '../../src/ui/seal';
import { dark, gradients, light, shadow, textPairs, type, useTheme } from '../../src/ui/theme';

/** WCAG 2 contrast ratio of two #RRGGBB colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([['light', light], ['dark', dark]] as const)('%s', (_name, p) => {
  test.each(textPairs)('$text on $on reaches $min', ({ text, on, min }) => {
    expect(contrast(p[text], p[on])).toBeGreaterThanOrEqual(min);
  });
  test('dark text reads on both ends of the amber fill', () => {
    for (const { color } of gradients.youFill.stops) expect(contrast(p.onFill, color)).toBeGreaterThanOrEqual(4.5);
  });
});

test('pairs that are too faint are not allowed', () => {
  const allowed = (text: string, on: string) => textPairs.find((x) => x.text === text && x.on === on);
  for (const on of ['field', 'youSoft', 'partnerSoft', 'plum']) expect(allowed('muted', on)).toBeUndefined();
  expect(allowed('ink', 'partner')).toBeUndefined();
  expect(allowed('onFill', 'partner')).toMatchObject({ min: 3 });
  expect(contrast(light.muted, light.field)).toBeLessThan(4.5); // why it is left out
});

test('each text style names one loaded font file and no weight', () => {
  const files = ['Newsreader_300Light', 'Newsreader_400Regular', 'Inter_400Regular', 'Inter_600SemiBold'];
  for (const style of Object.values(type)) {
    expect(files).toContain(style.fontFamily);
    expect(style).not.toHaveProperty('fontWeight');
  }
});

test('the theme follows the phone, also while open; no answer means light', async () => {
  const scheme = jest.spyOn(RN, 'useColorScheme').mockReturnValue('light');
  const { result, rerender } = await renderHook(() => useTheme());
  expect(result.current).toBe(light);
  scheme.mockReturnValue('dark');
  await rerender({});
  expect(result.current).toBe(dark);
  scheme.mockReturnValue(null as never);
  await rerender({});
  expect(result.current).toBe(light);
});

test('cards have a shadow in light mode only', () => {
  expect(shadow(light)).toBe('0 8px 20px rgba(60,45,25,0.13)');
  expect(shadow(dark)).toBe('none');
});

test('the seal is one closed outline inside its box', () => {
  expect(SEAL_PATH).toMatch(/^M[^M]*Z$/);
  const numbers = SEAL_PATH.match(/[\d.]+/g)!.map(Number);
  expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...numbers)).toBeLessThanOrEqual(SEAL_BOX);
});
