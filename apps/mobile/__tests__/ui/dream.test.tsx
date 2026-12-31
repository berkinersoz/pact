import * as RN from 'react-native';
import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { accessibilityLabel } from '@expo/ui/swift-ui/modifiers';
import { DreamCard } from '../../src/ui/DreamCard';
import { DreamPath, type Picture } from '../../src/ui/DreamPath';
import { cardSpots, stepSpots } from '../../src/ui/dreamPath';
import { clampSpot, photoSize } from '../../src/ui/photo';
import { PhotoFrame } from '../../src/ui/PhotoFrame';
import { Postcard } from '../../src/ui/Postcard';
import { StepReceipt } from '../../src/ui/StepReceipt';
import { Text } from '../../src/ui/Text';
import { hidden } from '../../test-tree';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));
const scheme = jest.spyOn(RN, 'useColorScheme');
beforeEach(() => scheme.mockReturnValue('light'));

const lisbon: Picture = { kind: 'postcard', postcard: 'lisbon' };
const photo: Picture = { kind: 'photo', uri: 'https://x.test/p.jpg', x: 0.5, y: 0.5, zoom: 1 };
const long = 'A slow train through the mountains and a week by the lake too'.slice(0, 60);
const drawn = () => JSON.stringify(screen.toJSON());

describe('places along the path', () => {
  test.each([4, 5, 6, 7, 8, 9, 10, 11, 12])('%i steps: from the first bend to the river, room for a finger at each', (n) => {
    const spots = stepSpots(n);
    expect(spots).toHaveLength(n);
    expect(spots[0]).toEqual({ x: 62, y: 582 });
    expect(spots.at(-1)).toEqual({ x: 204, y: 334 });
    spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(44)));
  });
  test.each([4, 12])('%i steps on the card stay inside it, left to right', (n) => {
    const xs = cardSpots(n).map((s) => s.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(xs[0]).toBeGreaterThan(16);
    expect(xs.at(-1)).toBeLessThan(334);
  });
});

describe('DreamPath', () => {
  const onStep = jest.fn();
  beforeEach(() => onStep.mockClear());
  const path = (over: Partial<Parameters<typeof DreamPath>[0]> = {}) => (
    <DreamPath name="A weekend in Lisbon" steps={8} taken={2} picture={lisbon} onStep={onStep} {...over} />
  );
  test('each step says where it stands and can be opened', async () => {
    await render(path());
    expect(screen.getByLabelText('2 of 8 steps taken. Next, step 3.')).toBeTruthy();
    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual([
      'Step 1, taken', 'Step 2, taken', 'Step 3, next', 'Step 4', 'Step 5', 'Step 6', 'Step 7', 'Step 8',
    ]);
    await fireEvent.press(screen.getByRole('button', { name: 'Step 4' }));
    expect(onStep.mock.calls).toEqual([[4]]);
  });
  test('taken steps have a tick, the others their number', async () => {
    await render(path());
    expect(screen.getAllByTestId('tick', hidden)).toHaveLength(2);
    expect(screen.queryByText('2', hidden)).toBeNull();
    for (const n of [3, 4, 8]) expect(screen.getByText(String(n), hidden)).toBeTruthy();
  });
  test('all taken: no next step', async () => {
    await render(path({ taken: 8 }));
    expect(screen.getByLabelText('8 of 8 steps taken.')).toBeTruthy();
    expect(screen.getAllByTestId('tick', hidden)).toHaveLength(8);
  });
  test('without onStep it is one picture', async () => {
    await render(path({ onStep: undefined }));
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByLabelText('2 of 8 steps taken. Next, step 3.')).toBeTruthy();
  });
  test('a photo stands in a frame where the town would be', async () => {
    await render(path());
    expect(screen.queryByTestId('billboard', hidden)).toBeNull();
    const town = drawn().length;
    await screen.rerender(path({ picture: photo }));
    expect(screen.getByTestId('billboard', hidden)).toBeTruthy();
    expect(drawn().length).toBeLessThan(town);
  });
  test('a postcard this version does not know shows a seal, not a crash', async () => {
    await render(path({ picture: { kind: 'postcard', postcard: 'northern-lights' } }));
    expect(screen.getByTestId('unknown-picture', hidden)).toBeTruthy();
  });
  test('night falls in dark mode', async () => {
    await render(path());
    const day = drawn();
    scheme.mockReturnValue('dark');
    await screen.rerender(path());
    expect(drawn()).not.toBe(day);
    expect(drawn()).toContain(String(RN.processColor('#29234A')));
  });
  test('a long name wraps', async () => {
    await render(path({ name: long }));
    expect(screen.getByText(long).props.numberOfLines).toBeUndefined();
  });
});

test('DreamCard is one button with its words', async () => {
  const onPress = jest.fn();
  await render(
    <DreamCard label="A weekend in Lisbon, 2 of 8 steps taken" steps={8} taken={2} picture={lisbon} onPress={onPress}
      line={<Text variant="body" tone="onDark">{long}</Text>} />,
  );
  expect(screen.getAllByTestId('tick', hidden)).toHaveLength(2);
  expect(screen.getByText(long, hidden).props.numberOfLines).toBeUndefined();
  await fireEvent.press(screen.getByRole('button', { name: 'A weekend in Lisbon, 2 of 8 steps taken' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('a DreamCard that is only a picture doesn’t swallow the button on it', async () => {
  await render(<DreamCard label="Lisbon, 8 steps" steps={8} taken={2} picture={lisbon} line={<Text variant="body" accessibilityRole="button">Change picture</Text>} />);
  const picture = screen.getByRole('image', { name: 'Lisbon, 8 steps' });
  expect(within(picture).queryByText('Change picture', hidden)).toBeNull();
  expect(screen.getByRole('button', { name: 'Change picture' })).toBeTruthy();
});

test.each(['lisbon', 'concert', 'dinner', 'sofa', 'something-new'])('Postcard %s can be chosen', async (postcard) => {
  const onPress = jest.fn();
  await render(<Postcard postcard={postcard} title={long} selected onPress={onPress} />);
  await fireEvent.press(screen.getByRole('button', { name: long, selected: true }));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.getByText(long).props.numberOfLines).toBeUndefined();
});

test('StepReceipt reads who kept what', async () => {
  await render(<StepReceipt step={2} dates="Dec 21 to 27" you="7 of 7" partner={{ name: 'Sam', count: '8 of 8' }} best="the long Sunday walk" />);
  for (const t of ['Step 2', 'Dec 21 to 27', 'You', '7 of 7', 'Sam', '8 of 8', 'Best moment: the long Sunday walk']) expect(screen.getByText(t)).toBeTruthy();
});

describe('placing a photo', () => {
  test('it always covers the frame', () => {
    expect(clampSpot({ x: 0, y: 0, zoom: 1 }, 1, 1)).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(clampSpot({ x: 0, y: 1, zoom: 2 }, 1, 1)).toEqual({ x: 0.25, y: 0.75, zoom: 2 });
    expect(clampSpot({ x: 0, y: 0, zoom: 1 }, 2, 1)).toEqual({ x: 0.25, y: 0.5, zoom: 1 });
    expect(clampSpot({ x: 0.5, y: 0.5, zoom: 9 }, 1, 1).zoom).toBe(4);
    expect(clampSpot({ x: 0.5, y: 0.5, zoom: 0 }, 1, 1).zoom).toBe(1);
  });
  test.each([[0.3], [1], [3.5]])('a photo of proportion %d has no gap at any corner or zoom', (ratio) => {
    const frame = { width: 300, height: 220 };
    const size = photoSize(frame, ratio);
    for (const zoom of [1, 1.7, 4]) for (const x of [0, 1]) for (const y of [0, 1]) {
      const s = clampSpot({ x, y, zoom }, ratio, 300 / 220);
      const left = 150 - s.x * size.width * zoom, top = 110 - s.y * size.height * zoom;
      expect(left).toBeLessThanOrEqual(1e-6);
      expect(top).toBeLessThanOrEqual(1e-6);
      expect(left + size.width * zoom).toBeGreaterThanOrEqual(300 - 1e-6);
      expect(top + size.height * zoom).toBeGreaterThanOrEqual(220 - 1e-6);
    }
  });
  test('the slider itself carries its name', async () => {
    await render(
      <GestureHandlerRootView>
        <PhotoFrame uri="https://x.test/p.jpg" x={0.5} y={0.5} zoom={2} zoomLabel="Zoom" onChange={jest.fn()} />
      </GestureHandlerRootView>,
    );
    expect(JSON.stringify(screen.toJSON())).toContain(JSON.stringify(accessibilityLabel('Zoom')));
  });
  test('a drag reports the new place once, when it ends', async () => {
    const onChange = jest.fn();
    await render(
      <GestureHandlerRootView>
        <PhotoFrame uri="https://x.test/p.jpg" x={0.5} y={0.5} zoom={2} zoomLabel="Zoom" onChange={onChange} />
      </GestureHandlerRootView>,
    );
    const { handlers } = getByGestureTestId('place-photo') as unknown as { handlers: Record<string, (...a: unknown[]) => void> };
    await act(async () => {
      handlers.onUpdate!({ translationX: -20, translationY: 0 });
      handlers.onUpdate!({ translationX: -5000, translationY: 0 });
      handlers.onEnd!({ translationX: -5000, translationY: 0 });
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].x).toBeGreaterThan(0.5);
    expect(onChange.mock.calls[0][0].x).toBeLessThanOrEqual(0.75);
    expect(onChange.mock.calls[0][0]).toMatchObject({ y: 0.5, zoom: 2 });
  });
});
