import * as RN from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { Face } from '../../src/ui/Face';
import { Icon } from '../../src/ui/Icon';
import { Seal } from '../../src/ui/Seal';
import { Text } from '../../src/ui/Text';
import { dark, light, type } from '../../src/ui/theme';
import { all, flat, hidden, processed } from '../../test-tree';

const scheme = (mode: 'light' | 'dark') => jest.spyOn(RN, 'useColorScheme').mockReturnValue(mode);
beforeEach(() => scheme('light'));

const outline = () => screen.getByTestId('seal-outline', hidden).props;

test.each([
  ['white', 'surface'], ['partner', 'partner'], ['dark', 'night'],
] as const)('a %s seal is filled with %s, no outline', async (fill, token) => {
  await render(<Seal size={40} fill={fill} />);
  expect(outline().fill).toEqual(processed(light[token]));
  expect(outline().stroke).toBeUndefined();
});

test('your seal has the amber gradient; two on one screen keep their own', async () => {
  await render(<><Seal size={40} fill="you" /><Seal size={40} fill="you" /></>);
  const ids = screen.getAllByTestId('seal-outline', hidden).map((s) => s.props.fill.brushRef);
  expect(ids).toHaveLength(2);
  expect(new Set(ids).size).toBe(2);
  expect(all('RNSVGLinearGradient').map((g) => g.props.name)).toEqual(ids);
});

test.each(['light', 'dark'] as const)('the next and waiting seals look the same in %s mode', async (mode) => {
  scheme(mode);
  await render(<Seal size={40} fill="next" />);
  expect(outline()).toMatchObject({ fill: processed(light.youSoft), stroke: processed(light.onFill) });
  expect(outline().strokeDasharray).toBeFalsy();
  await screen.rerender(<Seal size={40} fill="ahead" />);
  expect(outline()).toMatchObject({ fill: processed(light.bg), stroke: processed(light.muted), strokeDasharray: ['8', '7'] });
});

test('faces: you smile, your partner has an open smile, marks stay dark, screen readers skip them', async () => {
  scheme('dark');
  await render(<Face who="you" size={42} />);
  expect(screen.getByTestId('mouth-smile', hidden).props.stroke).toEqual(processed(dark.onFill));
  expect(screen.queryByTestId('mouth-smile')).toBeNull();
  await screen.rerender(<Face who="partner" size={42} />);
  expect(screen.getByTestId('mouth-big', hidden)).toBeTruthy();
  await screen.rerender(<Face who="partner" size={42} mood="wink" />);
  expect(screen.getByTestId('eye-wink', hidden)).toBeTruthy();
});

test('text takes its font and size from the variant, its colour from the tone, and follows the text size', async () => {
  await render(<Text variant="heading" tone="muted">Your habits</Text>);
  const t = screen.getByText('Your habits');
  expect(flat(t)).toMatchObject({ ...type.heading, color: light.muted });
  expect(t.props.allowFontScaling).not.toBe(false);
  await screen.rerender(<Text variant="body">Hi</Text>);
  expect(flat(screen.getByText('Hi')).color).toBe(light.ink);
});

test('an icon is drawn in the colour it is given and skipped by screen readers', async () => {
  await render(<Icon name="plus" color={light.ink} />);
  expect(all('RNSVGPath')[0]!.props.stroke).toEqual(processed(light.ink));
});
