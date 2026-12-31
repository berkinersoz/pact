import { screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';
import Tabs from '../app/(tabs)/_layout';
import { all } from '../test-tree';

jest.mock('../src/queries', () => ({ useCouple: () => ({ data: { couple: { id: 'c1' } } }) }));
jest.mock('../src/useFollow', () => ({ useFollow: jest.fn() }));
jest.mock('../src/useSync', () => ({ useSync: jest.fn() }));

test('four tabs, in order, with our own icons and words', async () => {
  const page = (name: string) => () => <Text>{name}</Text>;
  await renderRouter({
    '(tabs)/_layout': Tabs, '(tabs)/today': page('t'), '(tabs)/dream': page('d'), '(tabs)/jar': page('j'), '(tabs)/us': page('u'),
  }, { initialUrl: '/today' });
  expect(screen).toHavePathname('/today');
  const tabs = all('RNSTabsScreenIOS');
  expect(tabs.map((t) => t.props.title ?? t.props.tabTitle)).toEqual(['Today', 'Dream', 'Jar', 'Us']);
  expect(jest.requireMock('../src/useSync').useSync).toHaveBeenCalledWith('c1');
  expect(jest.requireMock('../src/useFollow').useFollow).toHaveBeenCalled();
  for (const t of tabs) expect(t.props.iconImageRenderingMode).toBe('template');
});
