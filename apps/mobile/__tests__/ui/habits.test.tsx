import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { carouselStops, contentWidth, sealSize, sealsFit } from '../../src/ui/carousel';
import { HabitCarousel, type HabitView } from '../../src/ui/HabitCarousel';
import { HabitRow } from '../../src/ui/HabitRow';
import { flat, hidden } from '../../test-tree';

jest.mock('expo-haptics');
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
}));

const habit = (id: string, over: Partial<HabitView> = {}): HabitView =>
  ({ id, name: `Habit ${id}`, who: 'someone who keeps going', count: 1, target: 3, doneToday: false, ...over });
const three = [habit('a'), habit('b'), habit('c')];

const onIndex = jest.fn(), onDone = jest.fn(), onUndo = jest.fn(), onTakeBack = jest.fn(), onOpen = jest.fn(), onPhoto = jest.fn();
beforeEach(() => jest.clearAllMocks());
const carousel = (habits: HabitView[], index: number) => (
  <GestureHandlerRootView>
    <HabitCarousel habits={habits} index={index} onIndex={onIndex} onDone={onDone} onUndo={onUndo} onTakeBack={onTakeBack} onOpen={onOpen} onPhoto={onPhoto} />
  </GestureHandlerRootView>
);
const scroll = () => screen.getByTestId('carousel');
const endAt = (x: number) =>
  fireEvent(scroll(), 'momentumScrollEnd', { nativeEvent: { contentOffset: { x, y: 0 } } });

describe('stops', () => {
  test('narrow phones and large text start with the list instead', () => {
    expect(sealsFit({ width: 375, fontScale: 1 })).toBe(true);
    expect(sealsFit({ width: 390, fontScale: 1.2 })).toBe(true);
    expect(sealsFit({ width: 320, fontScale: 1 })).toBe(false);
    expect(sealsFit({ width: 390, fontScale: 1.35 })).toBe(false);
  });
  test('one seal stays, two reach both ends, three have the middle one centred', () => {
    expect(carouselStops(1, 390)).toEqual([0]);
    expect(carouselStops(2, 390)).toEqual([0, 234]);
    expect(carouselStops(3, 390)).toEqual([0, 266, 532]);
  });
  test.each([320, 375, 390, 430])('at %i wide a neighbour always shows', (width) => {
    const size = sealSize(width);
    for (const count of [2, 3]) {
      const stops = carouselStops(count, width);
      expect(stops[count - 1]).toBeLessThanOrEqual(contentWidth(count, width) - width);
      stops.forEach((x, i) => {
        const left = (n: number) => 20 + n * (size + 12) - x;
        const seen = (n: number) => Math.min(width, left(n) + size) - Math.max(0, left(n));
        expect(seen(i)).toBe(size);
        const neighbours = [i - 1, i + 1].filter((n) => n >= 0 && n < count).map(seen);
        expect(Math.max(...neighbours)).toBeGreaterThanOrEqual(24);
      });
    }
  });
});

describe('HabitCarousel', () => {
  test('one habit: nothing to scroll, no dots', async () => {
    await render(carousel([habit('a')], 0));
    expect(scroll().props.scrollEnabled).toBe(false);
    expect(screen.queryByRole('adjustable')).toBeNull();
  });
  test('it scrolls to a stop at each habit', async () => {
    await render(carousel(three, 0));
    expect(scroll().props.scrollEnabled).toBe(true);
    expect(scroll().props.snapToOffsets).toEqual([0, 266, 532]);
  });
  test('only the current habit can be held', async () => {
    await render(carousel(three, 1));
    expect(screen.getAllByRole('button', { name: /Double-tap when done/ })).toHaveLength(1);
    const { handlers } = getByGestureTestId('hold') as unknown as { handlers: Record<string, (...a: unknown[]) => void> };
    await act(async () => {
      handlers.onBegin!({});
      handlers.onStart!({});
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(onDone.mock.calls).toEqual([['b', { x: 195, y: 422, size: 286 }]]);
  });
  test('tapping a neighbour goes to it', async () => {
    await render(carousel(three, 1));
    await fireEvent.press(screen.getByRole('button', { name: 'Show Habit c' }));
    expect(onIndex.mock.calls).toEqual([[2]]);
  });
  test('a swipe reports the new habit once, with one tick', async () => {
    await render(carousel(three, 0));
    await endAt(260);
    await endAt(266);
    expect(onIndex.mock.calls).toEqual([[1]]);
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });
  test('letting go exactly on a habit reports it, letting go between two waits for the scroll to settle', async () => {
    await render(carousel(three, 0));
    const letGoAt = (x: number) => fireEvent(scroll(), 'scrollEndDrag', { nativeEvent: { contentOffset: { x, y: 0 } } });
    await letGoAt(200);
    expect(onIndex).not.toHaveBeenCalled();
    await letGoAt(266);
    expect(onIndex.mock.calls).toEqual([[1]]);
  });
  test('landing back on the same habit reports nothing', async () => {
    await render(carousel(three, 1));
    await endAt(270);
    expect(onIndex).not.toHaveBeenCalled();
  });
  test('done today: says so and can be undone', async () => {
    await render(carousel([habit('a', { doneToday: true, count: 2 }), habit('b')], 0));
    expect(screen.getByText('Done for today')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Double-tap/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo: Habit a' }));
    expect(onUndo.mock.calls).toEqual([['a']]);
  });
  test('a habit waiting for the partner cannot be held, only taken back', async () => {
    const waiting = { line: "Waiting for Sam's half", detail: 'It starts when Sam seals it', action: 'Take it back' };
    await render(carousel([habit('a', { waiting })], 0));
    expect(screen.getByText(waiting.line)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Double-tap/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Take it back' }));
    expect(onTakeBack.mock.calls).toEqual([['a']]);
  });
  test('screen readers move through it as one control', async () => {
    await render(carousel(three, 1));
    const dots = screen.getByRole('adjustable');
    expect(dots.props.accessibilityValue).toEqual({ text: 'Habit 2 of 3' });
    await fireEvent(dots, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fireEvent(dots, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onIndex.mock.calls).toEqual([[2], [0]]);
  });
  test('it stops at the last habit', async () => {
    await render(carousel(three, 2));
    await fireEvent(screen.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onIndex).not.toHaveBeenCalled();
  });
  test('when the list gets shorter it moves to a habit that exists', async () => {
    await render(carousel(three, 2));
    await screen.rerender(carousel(three.slice(0, 2), 2));
    expect(onIndex.mock.calls).toEqual([[1]]);
    expect(screen.getByRole('button', { name: /^Habit b, .*Double-tap/ })).toBeTruthy();
  });
  test('no habits draws nothing', async () => {
    await render(carousel([], 0));
    expect(screen.queryByTestId('carousel')).toBeNull();
    expect(onIndex).not.toHaveBeenCalled();
  });
});

describe('words inside a seal', () => {
  const forty = 'Read a whole chapter before going to bed';
  test('they never grow with the phone, because the seal cannot', async () => {
    await render(carousel([habit('a', { note: 'Short first week' })], 0));
    const words = ['1 of 3 this week', 'Habit a', 'so that I can become', 'someone who keeps going', 'Short first week', 'Press and hold when done'];
    for (const w of words) for (const t of screen.getAllByText(w, hidden)) expect([w, t.props.maxFontSizeMultiplier]).toEqual([w, 1]);
  });
  test('the more there is to say, the smaller it is said', async () => {
    const shown = async (over: Partial<HabitView>) => {
      await render(carousel([habit('a', { name: 'Morning walk', who: 'a reader', ...over })], 0));
      const h = { name: over.name ?? 'Morning walk', who: over.who ?? 'a reader' };
      const got = [flat(screen.getAllByText(h.name, hidden)[0]!).fontSize, flat(screen.getAllByText(h.who, hidden)[0]!).fontSize];
      await screen.unmount();
      return got;
    };
    expect(await shown({})).toEqual([36, 20]);
    expect(await shown({ name: forty })).toEqual([26, 20]);
    expect(await shown({ name: forty, note: 'Short first week' })).toEqual([20, 20]);
    const who = 'someone who always finishes what I start';
    expect(await shown({ who })).toEqual([36, 14]);
    expect(await shown({ name: 'Practise guitar together', who, note: 'Short first week' })).toEqual([20, 14]);
    expect(await shown({ name: forty, who, note: 'Short first week' })).toEqual([20, 14]);
  });
});

test('going to a neighbour leaves the scroll to slide there by itself', async () => {
  await render(carousel(three, 0));
  const { contentOffset } = scroll().props;
  await screen.rerender(carousel(three, 2));
  // iOS jumps to a changed contentOffset at once, before the slide can start.
  expect(scroll().props.contentOffset).toEqual(contentOffset);
});

describe('opening and photos', () => {
  test('a tap on a seal opens it, whatever its state', async () => {
    await render(carousel([habit('a')], 0));
    await act(async () => { (getByGestureTestId('tap') as unknown as { handlers: Record<string, (...a: unknown[]) => void> }).handlers.onEnd!({}, true); await new Promise((r) => setTimeout(r, 20)); });
    await fireEvent(screen.getByRole('button', { name: /Double-tap/ }), 'accessibilityAction', { nativeEvent: { actionName: 'details' } });
    await screen.rerender(carousel([habit('b', { doneToday: true })], 0));
    await fireEvent.press(screen.getByRole('button', { name: 'Habit b, Done for today. Open details' }));
    await screen.rerender(carousel([habit('c', { waiting: { line: 'Resting', detail: 'x', action: 'Pick it up' } })], 0));
    await fireEvent.press(screen.getByRole('button', { name: 'Habit c, Resting. Open details' }));
    expect(onOpen.mock.calls).toEqual([['a'], ['a'], ['b'], ['c']]);
    expect(onDone).not.toHaveBeenCalled();
  });
  test('the hold says where the seal is', async () => {
    await render(carousel([habit('a')], 0));
    const { handlers } = getByGestureTestId('hold') as unknown as { handlers: Record<string, (...a: unknown[]) => void> };
    await act(async () => { handlers.onBegin!({}); handlers.onStart!({ absoluteX: 200, absoluteY: 400, x: 100, y: 143 }); await new Promise((r) => setTimeout(r, 20)); });
    expect(onDone.mock.calls).toEqual([['a', { x: 243, y: 400, size: 286 }]]);
  });
  test('a camera beside Undo, named after what it does', async () => {
    await render(carousel([habit('a', { doneToday: true })], 0));
    await fireEvent.press(screen.getByRole('button', { name: 'Add a photo: Habit a' }));
    expect(onPhoto.mock.calls).toEqual([['a']]);
    await screen.rerender(carousel([habit('a', { doneToday: true, photoPath: 'p' })], 0));
    expect(screen.getByRole('button', { name: 'See the photo: Habit a' })).toBeTruthy();
  });
  test('half an outline on every seal with one half, also the one you can hold', async () => {
    const outlines = () => screen.queryAllByTestId('half-outline', hidden).length;
    await render(carousel([habit('a', { state: 'alone', half: 'Your half is sealed' }), habit('b', { state: 'sealed' })], 0));
    expect(outlines()).toBe(1);
    expect(screen.getAllByText('Your half is sealed', hidden)).toHaveLength(2);
    expect(screen.queryAllByText('so that I can become', hidden)).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Double-tap/ })).toBeTruthy();
  });
});

describe('HabitRow', () => {
  test('the words open it, and a row with one half says so', async () => {
    await render(<HabitRow habit={habit('a', { half: 'Your half is sealed' })} onDone={onDone} onUndo={onUndo} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Habit a, 1 of 3 this week. Your half is sealed. Open details' }));
    expect(onOpen.mock.calls).toEqual([['a']]);
    expect(screen.getByRole('button', { name: 'Mark done: Habit a' })).toBeTruthy();
  });
  test('one that waits has its own button and no plus', async () => {
    const waiting = { line: "Waiting for Sam's half", detail: 'It starts when Sam seals it', action: 'Take it back' };
    await render(<HabitRow habit={habit('a', { waiting })} onDone={onDone} onUndo={onUndo} onOpen={onOpen} onTakeBack={onTakeBack} />);
    expect(screen.getByText(waiting.detail)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Mark done/ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Take it back' }));
    expect(onTakeBack.mock.calls).toEqual([['a']]);
  });

  test('open: plus marks it done', async () => {
    await render(<HabitRow habit={habit('a')} onDone={onDone} onUndo={onUndo} onOpen={onOpen} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mark done: Habit a' }));
    expect(onDone.mock.calls).toEqual([['a']]);
    expect(flat(screen.getByText('Habit a')).textDecorationLine).not.toBe('line-through');
  });
  test('done: undo, and the name is struck through', async () => {
    await render(<HabitRow habit={habit('a', { doneToday: true })} onDone={onDone} onUndo={onUndo} onOpen={onOpen} onPhoto={onPhoto} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo: Habit a' }));
    expect(onUndo.mock.calls).toEqual([['a']]);
    expect(flat(screen.getByText('Habit a')).textDecorationLine).toBe('line-through');
  });
  test('a long name gets the room it needs', async () => {
    const name = 'Practise the piano before breakfast time';
    await render(<HabitRow habit={habit('a', { name })} onDone={onDone} onUndo={onUndo} onOpen={onOpen} />);
    const row = flat(screen.getByTestId('habit-row'));
    expect(row.minHeight).toBe(96);
    expect(row.height).toBeUndefined();
    expect(screen.getByText(name).props.numberOfLines).toBeUndefined();
    await render(carousel([habit('a', { name })], 0));
    for (const t of screen.getAllByText(name, hidden)) expect(t.props.numberOfLines).toBeUndefined();
  });
});
