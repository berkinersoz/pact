import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import * as RN from 'react-native';
import { copy } from '../../src/copy';
import { Button } from '../../src/ui/Button';
import { ChoicePair } from '../../src/ui/ChoicePair';
import { Group, Row } from '../../src/ui/Row';
import { Screen } from '../../src/ui/Screen';
import { Text } from '../../src/ui/Text';
import { TextField } from '../../src/ui/TextField';
import { light } from '../../src/ui/theme';
import { snapTime, TimeField } from '../../src/ui/TimeField';
import { WeekdayPicker } from '../../src/ui/WeekdayPicker';
import { all, flat } from '../../test-tree';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockWindow }));
jest.spyOn(RN, 'useColorScheme').mockReturnValue('light');
beforeEach(() => Object.assign(mockWindow, { width: 390, fontScale: 1 }));

const inScroll = (text: string) => {
  let node = screen.getByText(text).parent;
  while (node && node.type !== 'RCTScrollView') node = node.parent;
  return node !== null && node !== undefined;
};

describe('Screen', () => {
  test('a header, a way back and out, content that scrolls and buttons that stay', async () => {
    const back = jest.fn();
    const close = jest.fn();
    await render(
      <Screen title="Settings" onBack={back} onClose={close} footer={<Button label="Save" kind="primary" onPress={() => {}} />}>
        <Text variant="body">Words</Text>
      </Screen>,
    );
    expect(screen.getByRole('header', { name: 'Settings' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: copy.nav.back }));
    await fireEvent.press(screen.getByRole('button', { name: copy.nav.close }));
    expect([back, close].map((f) => f.mock.calls.length)).toEqual([1, 1]);
    expect([inScroll('Words'), inScroll('Save')]).toEqual([true, false]);
  });

  test('the first tap on a button counts while the keyboard is open', async () => {
    await render(<Screen><Text variant="body">Words</Text></Screen>);
    expect(all('RCTScrollView')[0]!.props.keyboardShouldPersistTaps).toBe('handled');
    expect(screen.queryByRole('button')).toBeNull();
  });
});

test('a field is named by its label, and reads and shows what is wrong', async () => {
  const onChange = jest.fn();
  const view = await render(<TextField label="Your email" value="a" onChange={onChange} />);
  const field = screen.getByLabelText('Your email');
  await fireEvent.changeText(field, 'ab');
  expect(onChange).toHaveBeenCalledWith('ab');
  expect(screen.queryByRole('alert')).toBeNull();
  await view.rerender(<TextField label="Your email" value="a" onChange={onChange} error="Check this" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Check this');
});

test('a row is a button only when it does something', async () => {
  const onPress = jest.fn();
  await render(
    <Group>
      <Row label="Settle-up" value="Sun 18:00" onPress={onPress} />
      <Row label="Email" value="alex@example.com" />
      <Row label="Delete my account" tone="danger" onPress={onPress} />
    </Group>,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Settle-up, Sun 18:00' }));
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: /Email/ })).toBeNull();
  expect(flat(screen.getByText('Delete my account')).color).toBe(light.danger);
  expect(screen.getAllByRole('button')).toHaveLength(2);
});

test('with large text a row keeps most of its width for its words, and buttons go under them', async () => {
  const words = () => flat(screen.getByText('Wash the car').parent!);
  await render(<Row label="Wash the car" end={<Button label="Say yes" kind="pill" onPress={() => {}} />} />);
  expect(words().flexBasis).not.toBe('60%');
  Object.assign(mockWindow, { fontScale: 2 });
  await screen.rerender(<Row label="Wash the car" end={<Button label="Say yes" kind="pill" onPress={() => {}} />} />);
  expect(words().flexBasis).toBe('60%');
  expect(flat(screen.getByText('Wash the car').parent!.parent!).flexWrap).toBe('wrap');
});

test('titles stop growing before a long word breaks', async () => {
  await render(<Text variant="display">Notifications</Text>);
  expect(screen.getByText('Notifications').props.maxFontSizeMultiplier).toBe(1.6);
});

test('the week starts on Monday and says whole day names', async () => {
  const onChange = jest.fn();
  await render(<WeekdayPicker value={0} onChange={onChange} />);
  const names = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
  expect(names).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  expect(screen.getByRole('button', { name: 'Sunday' })).toBeSelected();
  expect(screen.getByRole('button', { name: 'Monday' })).not.toBeSelected();
  await fireEvent.press(screen.getByRole('button', { name: 'Friday' }));
  expect(onChange).toHaveBeenCalledWith(5);
  for (const b of all('View').filter((n) => n.props.testID === 'weekday')) expect(flat(b).minHeight).toBeGreaterThanOrEqual(44);
});

test('on a narrow phone the days that wrap stay together at the start', async () => {
  Object.assign(mockWindow, { width: 320 });
  await render(<WeekdayPicker value={0} onChange={() => {}} />);
  expect(flat(all('View').find((n) => n.props.accessibilityLabel === 'Settle-up day')!).justifyContent).toBe('flex-start');
});

test('a pill gives way instead of leaving the screen, with room around large words', async () => {
  await render(<Button label="Edit dream" kind="pill" onPress={() => {}} />);
  expect(flat(screen.getByRole('button')).flexShrink).toBe(1);
});

test.each([['18:07', '18:00'], ['18:08', '18:15'], ['18:53', '19:00'], ['23:55', '23:45'], ['00:00', '00:00']])(
  'settle time %s becomes %s', (from, to) => expect(snapTime(from, 15)).toBe(to));

test('a reminder keeps its minute', () => expect(snapTime('07:41', 1)).toBe('07:41'));

test('the time field gives the snapped time', async () => {
  const onChange = jest.fn();
  await render(<TimeField label="Time" detail="London time" value="18:00" step={15} onChange={onChange} />);
  expect(screen.getByText('London time')).toBeTruthy();
  const picked = new Date();
  picked.setHours(20, 22, 0, 0);
  const picker = all('ViewManagerAdapter_ExpoUI').find((n) => 'selection' in n.props)!;
  expect(new Date(picker.props.selection).getHours()).toBe(18);
  await fireEvent(screen.root!.queryAll((n) => 'selection' in n.props)[0]!, 'dateChange', { nativeEvent: { date: picked } });
  expect(onChange).toHaveBeenCalledWith('20:15');
});

function Pair() {
  const [value, setValue] = useState<'yours' | 'theirs'>('theirs');
  return (
    <ChoicePair label="Steps" partner="Sam" value={value} onChange={setValue}
      yours={<Text variant="item">8 steps</Text>} theirs={<Text variant="item">6 steps</Text>} yoursLabel="8 steps" theirsLabel="6 steps" />
  );
}
test('choosing between two versions: one is chosen, marked by more than its colour', async () => {
  await render(<Pair />);
  expect(screen.getByRole('radio', { name: "Sam's: 6 steps" })).toBeChecked();
  await fireEvent.press(screen.getByRole('radio', { name: 'Yours: 8 steps' }));
  expect(screen.getByRole('radio', { name: 'Yours: 8 steps' })).toBeChecked();
  expect(screen.getByRole('radio', { name: "Sam's: 6 steps" })).not.toBeChecked();
  expect(flat(screen.getByTestId('choice-yours')).backgroundColor).toBe(light.youSoft);
  expect(screen.getAllByTestId('chosen', { includeHiddenElements: true })).toHaveLength(1);
});

test('two versions stand above each other when the text is large', async () => {
  mockWindow.fontScale = 2;
  await render(<Pair />);
  expect(flat(screen.getByTestId('choice-pair')).flexDirection).toBe('column');
});

test('a button for leaving or deleting is red', async () => {
  await render(<Button label="Delete for good" kind="danger" onPress={() => {}} />);
  expect(flat(screen.getByText('Delete for good')).color).toBe(light.danger);
  expect(flat(screen.getByTestId('button-box')).backgroundColor).toBe(light.field);
});
