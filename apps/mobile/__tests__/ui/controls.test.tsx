import { fireEvent, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Button } from '../../src/ui/Button';
import { Chip } from '../../src/ui/Chip';
import { IconButton } from '../../src/ui/IconButton';
import { Segmented } from '../../src/ui/Segmented';
import { NumberRow, Stepper } from '../../src/ui/Stepper';
import { Switch } from '../../src/ui/Switch';
import { light } from '../../src/ui/theme';
import { flat } from '../../test-tree';

jest.mock('expo-haptics');
const fn = jest.fn();
beforeEach(() => jest.clearAllMocks());

describe('Button', () => {
  test.each(['primary', 'light', 'dark', 'pill'] as const)('%s: one press, once, by its label', async (kind) => {
    await render(<Button kind={kind} label="Back to Today" onPress={fn} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back to Today' }));
    expect(fn).toHaveBeenCalledTimes(1);
  });
  test('loading: keeps its name, says it is busy, does not fire', async () => {
    await render(<Button kind="primary" label="Continue" loading onPress={fn} />);
    const b = screen.getByRole('button', { name: 'Continue', busy: true });
    await fireEvent.press(b);
    expect(fn).not.toHaveBeenCalled();
  });
  test('disabled: does not fire', async () => {
    await render(<Button kind="primary" label="Continue" disabled onPress={fn} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Continue', disabled: true }));
    expect(fn).not.toHaveBeenCalled();
  });
  test('grows with the text instead of clipping it', async () => {
    await render(<Button kind="primary" label="Continue" onPress={fn} />);
    const box = flat(screen.getByTestId('button-box'));
    expect(box.minHeight).toBe(54);
    expect(box.height).toBeUndefined();
  });
});

test('IconButton is read by its label and is 44 wide and high', async () => {
  await render(<IconButton icon="close" label="Close" onPress={fn} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
  expect(fn).toHaveBeenCalledTimes(1);
  expect(flat(screen.getByTestId('icon-button-box'))).toMatchObject({ width: 44, height: 44 });
});

test('Chip says whether it is selected', async () => {
  await render(<Chip label="after dinner" selected onPress={fn} />);
  await fireEvent.press(screen.getByRole('button', { name: 'after dinner', selected: true }));
  expect(fn).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button')).toHaveStyle({ maxWidth: '100%' });
  await screen.rerender(<Chip label="after dinner" selected={false} onPress={fn} />);
  expect(screen.getByRole('button', { selected: false })).toBeTruthy();
});

test('Switch is read by its label, amber when on, and passes the new value', async () => {
  await render(<Switch label="Reminder" value={false} onChange={fn} />);
  const s = screen.getByRole('switch', { name: 'Reminder' });
  await fireEvent(s, 'valueChange', true);
  expect(fn).toHaveBeenCalledWith(true);
  expect(JSON.stringify(screen.toJSON())).toContain(light.you);
});

test('Segmented: choosing another fires once with a tick; the chosen one does nothing', async () => {
  const options = [{ value: 'todo', label: 'To do, 3' }, { value: 'done', label: 'Done, 4' }];
  await render(<Segmented label="Which jar" options={options} value="todo" onChange={fn} />);
  await fireEvent.press(screen.getByRole('button', { name: 'To do, 3', selected: true }));
  expect(fn).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: 'Done, 4', selected: false }));
  expect(fn.mock.calls).toEqual([['done']]);
  expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
});

describe('Stepper', () => {
  const stepper = (value: number) => (
    <Stepper label="Steps" value={value} min={4} max={12} say={(n) => `${n} steps`} less="One step less" more="One step more" onChange={fn} />
  );
  const adjust = (actionName: string) =>
    fireEvent(screen.getByRole('adjustable', { name: 'Steps' }), 'accessibilityAction', { nativeEvent: { actionName } });
  test('screen readers adjust it as one control', async () => {
    await render(stepper(8));
    expect(screen.getByRole('adjustable', { name: 'Steps' }).props.accessibilityValue).toEqual({ text: '8 steps' });
    await adjust('increment');
    await adjust('decrement');
    expect(fn.mock.calls).toEqual([[9], [7]]);
  });
  test('it stops at both ends', async () => {
    await render(stepper(12));
    await adjust('increment');
    await fireEvent.press(screen.getByTestId('stepper-more', { includeHiddenElements: true }));
    await screen.rerender(stepper(4));
    await adjust('decrement');
    await fireEvent.press(screen.getByTestId('stepper-less', { includeHiddenElements: true }));
    expect(fn).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('stepper-more', { includeHiddenElements: true }));
    expect(fn.mock.calls).toEqual([[5]]);
  });
});

test('NumberRow offers every number, says which is chosen, and ignores a tap on it', async () => {
  await render(<NumberRow label="Times a week" min={1} max={7} value={4} say={(n) => `${n} a week`} onChange={fn} />);
  expect(screen.getAllByRole('button')).toHaveLength(7);
  await fireEvent.press(screen.getByRole('button', { name: '4 a week', selected: true }));
  expect(fn).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole('button', { name: '7 a week' }));
  expect(fn.mock.calls).toEqual([[7]]);
});
