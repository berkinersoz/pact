import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import * as RN from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Gallery } from '../../src/screens/gallery';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('react-native-reanimated', () => ({
  __esModule: true, ...jest.requireActual('react-native-reanimated'), useReducedMotion: jest.fn(() => false),
}));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));

const scheme = jest.spyOn(RN, 'useColorScheme');
const onSheet = jest.fn();
const show = () => render(<GestureHandlerRootView><Gallery onSheet={onSheet} /></GestureHandlerRootView>);

test.each([
  ['light', 'light', false], ['dark', 'dark', false], ['Reduce Motion', 'light', true],
] as const)('the whole gallery draws without a complaint: %s', async (_, mode, still) => {
  scheme.mockReturnValue(mode);
  jest.mocked(useReducedMotion).mockReturnValue(still);
  const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
  const warnings = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await show();
  expect(errors.mock.calls).toEqual([]);
  expect(warnings.mock.calls).toEqual([]);
  errors.mockRestore();
  warnings.mockRestore();
});

test('it opens the sheet, and plays the seal', async () => {
  scheme.mockReturnValue('light');
  jest.mocked(useReducedMotion).mockReturnValue(false);
  await show();
  await fireEvent.press(screen.getByRole('button', { name: 'Open a sheet' }));
  expect(onSheet).toHaveBeenCalledTimes(1);
  await act(async () => { await fireEvent.press(screen.getByRole('button', { name: 'Play the seal' })); });
  expect(screen.getByTestId('wipe', { includeHiddenElements: true })).toBeTruthy();
});

test('every component is in it', () => {
  const root = join(__dirname, '../../src');
  const code = [
    readFileSync(join(root, 'screens/gallery/index.tsx'), 'utf8'),
    readFileSync(join(root, 'screens/gallery/sheet.tsx'), 'utf8'),
  ].join('\n');
  // Pieces that only other components use.
  const inside = ['Photo', 'DreamPicture'];
  const missing = readdirSync(join(root, 'ui')).filter((f) => f.endsWith('.tsx')).map((f) => f.slice(0, -4))
    .filter((name) => !inside.includes(name) && !new RegExp(`<${name}\\b`).test(code));
  expect(missing).toEqual([]);
});
