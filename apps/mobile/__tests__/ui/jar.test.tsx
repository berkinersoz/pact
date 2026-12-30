import { useReducedMotion } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { artFor } from '../../src/ui/art/favourArt';
import { Jar, type JarItem } from '../../src/ui/Jar';
import { MemoryCard } from '../../src/ui/MemoryCard';
import { light } from '../../src/ui/theme';
import { flat, hidden } from '../../test-tree';

jest.mock('expo-haptics');
jest.mock('react-native-reanimated', () => ({
  __esModule: true, ...jest.requireActual('react-native-reanimated'), useReducedMotion: jest.fn(() => false),
}));
beforeEach(() => jest.clearAllMocks());

const items: JarItem[] = Array.from({ length: 9 }, (_, i) => ({ id: `f${i}`, text: `Favour ${i}`, from: i % 2 ? 'partner' : 'you' }));
const onPress = jest.fn();
const jar = (over: Partial<Parameters<typeof Jar>[0]> = {}) => (
  <Jar kind="todo" items={items} open label="To do, 9 favours" onPress={onPress} {...over} />
);

describe('Jar', () => {
  test('the open jar is large, the other half its size', async () => {
    await render(jar());
    expect(flat(screen.getByTestId('jar-size', hidden)).transform).toEqual([{ scale: 1 }]);
    await screen.rerender(jar({ open: false }));
    expect(flat(screen.getByTestId('jar-size', hidden)).transform).toEqual([{ scale: 0.5 }]);
  });
  test('it shows six notes at most, and says how many there are', async () => {
    await render(jar());
    expect(screen.getAllByTestId('note', hidden)).toHaveLength(6);
    await fireEvent.press(screen.getByRole('button', { name: 'To do, 9 favours', selected: true }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  test('a note wears the colour of who gives it, softer for a partner', async () => {
    await render(jar());
    const [mine, theirs] = screen.getAllByTestId('note', hidden);
    expect(flat(mine!).backgroundColor).toBe(light.you);
    expect(flat(theirs!).backgroundColor).toBe(light.partnerSoft);
  });
  test('favours done become seals', async () => {
    await render(jar({ kind: 'done' }));
    expect(screen.getAllByTestId('medal', hidden)).toHaveLength(6);
    expect(screen.queryAllByTestId('note', hidden)).toHaveLength(0);
  });
  test('an empty jar', async () => {
    await render(jar({ items: [], label: 'To do, nothing' }));
    expect(screen.queryAllByTestId('note', hidden)).toHaveLength(0);
  });
  test('one thud per shake, also when nothing may move', async () => {
    await render(jar());
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    await screen.rerender(jar({ shaking: true }));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
    await screen.rerender(jar({ shaking: false }));
    jest.mocked(useReducedMotion).mockReturnValue(true);
    await screen.rerender(jar({ shaking: true }));
    expect(Haptics.impactAsync).toHaveBeenCalledTimes(2);
    expect(flat(screen.getByTestId('jar-shake', hidden)).transform).toEqual([{ rotate: '0deg' }]);
    jest.mocked(useReducedMotion).mockReturnValue(false);
  });
});

describe('MemoryCard', () => {
  test('its art, or the photo if there is one', async () => {
    await render(<MemoryCard title="A love note" caption="From you, Nov 10" art="letter" size="small" />);
    expect(screen.getByTestId('art', hidden)).toBeTruthy();
    await screen.rerender(<MemoryCard title="A love note" caption="From you, Nov 10" art="letter" size="small" photoUri="https://x.test/p.jpg" />);
    expect(screen.queryByTestId('art', hidden)).toBeNull();
    expect(screen.getByTestId('photo', hidden)).toBeTruthy();
  });
  test('the large card also has the line about it', async () => {
    await render(<MemoryCard title="A love note" line="Read it on the train" caption="From you, Nov 10" art="letter" size="large" />);
    for (const t of ['A love note', 'Read it on the train', 'From you, Nov 10']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
  test('it opens when it can', async () => {
    await render(<MemoryCard title="A love note" caption="From you, Nov 10" art="nothing we know" size="small" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'A love note, From you, Nov 10' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

test.each([
  ['Breakfast in bed', 'breakfast'], ['Cook dinner tonight', 'dinner'], ['Write a love note', 'letter'],
  ['Make the morning coffee all week', 'mug'], ['Run a bath', 'bath'], ['Clean the bathroom', 'seal'], ['Fold the laundry', 'seal'],
])('%s → %s', (text, art) => expect(artFor(text)).toBe(art));
