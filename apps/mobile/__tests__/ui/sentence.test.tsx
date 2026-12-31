import { fireEvent, render, screen } from '@testing-library/react-native';
import { BlankInput } from '../../src/ui/BlankInput';
import { Sentence, type SentencePart } from '../../src/ui/Sentence';
import { light } from '../../src/ui/theme';
import { flat, hidden } from '../../test-tree';

const parts: SentencePart[] = [
  { text: 'I will ' },
  { id: 'what', value: 'take a walk', placeholder: 'do something' },
  { text: ', ' },
  { id: 'cue', value: '', placeholder: 'after what?' },
  { text: '.' },
];
const onPart = jest.fn();
beforeEach(() => jest.clearAllMocks());

describe('Sentence', () => {
  test('every blank is one button, wherever it is touched', async () => {
    await render(<Sentence parts={parts} onPart={onPart} />);
    expect(screen.getAllByRole('button').map((b) => b.props.accessibilityLabel)).toEqual(['take a walk', 'after what?']);
    await fireEvent.press(screen.getByText('take'));
    await fireEvent.press(screen.getByText('walk', hidden));
    expect(onPart.mock.calls).toEqual([['what'], ['what']]);
  });
  test('an empty blank shows its question, fainter while it is being filled in', async () => {
    await render(<Sentence parts={parts} onPart={onPart} />);
    expect(flat(screen.getByText('after')).color).toBe(light.ink);
    await screen.rerender(<Sentence parts={parts} active="cue" onPart={onPart} />);
    expect(flat(screen.getByText('after')).color).toBe(light.muted);
    expect(screen.getByRole('button', { name: 'after what?', selected: true })).toBeTruthy();
  });
  test('without onPart it is read as one plain sentence', async () => {
    await render(<Sentence parts={[...parts.slice(0, 3), { text: 'after lunch.' }]} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByLabelText('I will take a walk, after lunch.')).toBeTruthy();
  });
  test('a comma or full stop never starts a line: it stays with the word before it', async () => {
    await render(<Sentence parts={parts} />);
    const comma = screen.getByText(',', hidden), walk = screen.getByText('walk', hidden);
    const chunk = (e: typeof comma) => { let n = e.parent; while (n && n.props.testID !== 'chunk') n = n.parent; return n; };
    expect(chunk(comma)).toBeTruthy();
    expect(chunk(comma)).toBe(chunk(walk));
  });
});

describe('BlankInput', () => {
  const onChange = jest.fn(), onBack = jest.fn(), onNext = jest.fn();
  const bar = (over: Partial<Parameters<typeof BlankInput>[0]> = {}) => (
    <BlankInput label="After what?" value="after" placeholder="after dinner" ideas={['after dinner', 'after work']} canBack canNext
      backLabel="Previous" nextLabel="Next" onChange={onChange} onBack={onBack} onNext={onNext} {...over} />
  );
  test('typing, an idea and the arrows', async () => {
    await render(bar());
    await fireEvent.changeText(screen.getByLabelText('After what?'), 'after lunch');
    await fireEvent.press(screen.getByRole('button', { name: 'after work' }));
    expect(onChange.mock.calls).toEqual([['after lunch'], ['after work']]);
    await fireEvent.press(screen.getByRole('button', { name: 'Previous' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Next' }));
    expect([onBack, onNext].map((f) => f.mock.calls.length)).toEqual([1, 1]);
  });
  test('the idea in use is marked', async () => {
    await render(bar({ value: 'after work' }));
    expect(screen.getByRole('button', { name: 'after work', selected: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'after dinner', selected: false })).toBeTruthy();
  });
  test('the keyboard\'s own next key goes on only when it may', async () => {
    await render(bar({ canNext: false }));
    await fireEvent(screen.getByLabelText('After what?'), 'submitEditing');
    expect(onNext).not.toHaveBeenCalled();
    await screen.rerender(bar());
    await fireEvent(screen.getByLabelText('After what?'), 'submitEditing');
    expect(onNext).toHaveBeenCalledTimes(1);
  });
  test('it takes as many letters as the API: 40', async () => {
    await render(bar());
    expect(screen.getByLabelText('After what?').props.maxLength).toBe(40);
  });
});
