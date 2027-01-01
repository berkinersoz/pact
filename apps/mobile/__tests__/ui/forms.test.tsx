import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { copy } from '../../src/copy';
import { FavourPicker } from '../../src/ui/FavourPicker';
import { ReminderField } from '../../src/ui/ReminderField';
import { RepeatField } from '../../src/ui/RepeatField';
import { favourRow, memberRow, SAM } from '../../test-rows';

jest.mock('expo-haptics');
const onChange = jest.fn();
beforeEach(() => jest.clearAllMocks());
const sam = memberRow({ user_id: SAM, display_name: 'Sam' });
const menu = [favourRow({ title: 'A quiet hour' })];

test('a favour: an idea, or your own words', async () => {
  await render(<FavourPicker value="A quiet hour" menu={menu} partner={sam} onChange={onChange} />);
  expect(screen.getByRole('button', { name: 'A quiet hour', selected: true })).toBeTruthy();
  expect(screen.queryByText(copy.habit.waitingYes('Sam'))).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Cook dinner tonight' }));
  await fireEvent.changeText(screen.getByLabelText(copy.favours.ownLabel), 'a song');
  expect(onChange.mock.calls).toEqual([['Cook dinner tonight'], ['a song']]);
  await screen.rerender(<FavourPicker value="a song" menu={menu} partner={sam} onChange={onChange} />);
  expect(screen.getByText("Waiting for Sam's yes")).toBeTruthy();
  await screen.rerender(<FavourPicker value="pay you 5" menu={menu} partner={sam} onChange={onChange} />);
  expect(screen.getByText(copy.favours.noMoney)).toBeTruthy();
});
test('how often', async () => {
  await render(<RepeatField value={4} onChange={onChange} detail="Sam wrote 3x a week" />);
  expect(screen.getByText('4x a week, any days')).toBeTruthy();
  expect(screen.getByText('Sam wrote 3x a week')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '7 a week' }));
  expect(onChange).toHaveBeenCalledWith(7);
});
test('a reminder off and on again keeps its time', async () => {
  await render(<ReminderField value="07:15" usual="20:30" onChange={onChange} />);
  await fireEvent(screen.getByRole('switch'), 'valueChange', false);
  await screen.rerender(<ReminderField value={null} usual="20:30" onChange={onChange} />);
  expect(screen.queryByText(copy.habit.reminderTime)).toBeNull();
  await fireEvent(screen.getByRole('switch'), 'valueChange', true);
  expect(onChange.mock.calls).toEqual([[null], ['07:15']]);
});
test('your own words may begin with an idea', async () => {
  const Form = () => { const [value, set] = useState(''); return <FavourPicker value={value} menu={menu} partner={sam} onChange={set} />; };
  await render(<Form />);
  const field = () => screen.getByLabelText(copy.favours.ownLabel);
  await fireEvent.changeText(field(), 'Breakfast in bed');
  expect(field().props.value).toBe('Breakfast in bed');
  await fireEvent.press(screen.getByRole('button', { name: 'Wash the car' }));
  expect(field().props.value).toBe('');
});
