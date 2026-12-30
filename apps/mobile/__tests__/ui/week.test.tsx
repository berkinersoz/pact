import * as RN from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ringArcs } from '../../src/ui/arcs';
import { DaySeal } from '../../src/ui/DaySeal';
import { dark, light } from '../../src/ui/theme';
import { HalfRing, WeekRing } from '../../src/ui/WeekRing';
import { all, flat, hidden, processed } from '../../test-tree';

describe('ringArcs', () => {
  test.each([1, 2, 3, 4, 5, 6, 7])('%i times a week: as many equal arcs, 6 degrees apart', (target) => {
    const arcs = ringArcs(target);
    expect(arcs).toHaveLength(target);
    arcs.forEach((a, i) => {
      expect(a.to - a.from).toBeCloseTo(360 / target - 6);
      if (i > 0) expect(a.from - arcs[i - 1]!.to).toBeCloseTo(6);
    });
    expect(arcs.at(-1)!.to).toBeCloseTo(357);
  });
  test('the path ends where the arc ends, the long way round for more than half a circle', () => {
    const [x, y, , , , large, sweep, x2, y2] = ringArcs(1)[0]!.path.match(/-?[\d.]+/g)!.map(Number);
    expect([large, sweep]).toEqual([1, 1]);
    expect([x, y]).toEqual([136.18, 12.16]); // just right of the top
    expect([x2, y2]).toEqual([123.82, 12.16]); // just left of it
    expect(ringArcs(2)[0]!.path.match(/-?[\d.]+/g)!.map(Number)[5]).toBe(0);
  });
});

const arcColours = () => all('RNSVGPath').map((a) => a.props.stroke);
const on = processed(light.you), off = processed(light.ringOff);

test.each([[0, [off, off, off]], [1, [on, off, off]], [3, [on, on, on]], [4, [on, on, on]]])(
  '%i of 3 done', async (count, colours) => {
    await render(<WeekRing count={count} target={3} label={`${count} of 3 this week`} />);
    expect(arcColours()).toEqual(colours);
    expect(screen.getByLabelText(`${count} of 3 this week`)).toBeTruthy();
  },
);

test('the ring for sealing: your half is amber, your partner\'s violet, faint until sealed', async () => {
  await render(<HalfRing you partner={false} />);
  const [left, right] = all('RNSVGPath');
  expect(left!.props).toMatchObject({ stroke: processed(light.you), strokeOpacity: 1 });
  expect(right!.props).toMatchObject({ stroke: processed(light.partner), strokeOpacity: 0.38 });
});

describe('DaySeal', () => {
  const fills = () => screen.queryAllByTestId(/^half-/, hidden).map((h) => h.props.fill);
  const day = (over: Partial<Parameters<typeof DaySeal>[0]> = {}) => (
    <DaySeal day={29} label="Tuesday 29. You: a rest day. Sam: Read 20 pages." you={false} partner={false} {...over} />
  );
  const you = processed(light.you), partner = processed(light.partner), empty = processed(light.dayEmpty);
  test.each([
    [true, true, [you, partner]], [true, false, [you, empty]], [false, true, [empty, partner]], [false, false, [empty, empty]],
  ])('you %s, partner %s', async (y, s, colours) => {
    await render(day({ you: y, partner: s }));
    expect(fills()).toEqual(colours);
    expect(screen.getByText('29')).toBeTruthy();
  });
  test('it is one button with the day in words', async () => {
    const onPress = jest.fn();
    await render(day({ onPress, selected: true }));
    await fireEvent.press(screen.getByRole('button', { name: 'Tuesday 29. You: a rest day. Sam: Read 20 pages.', selected: true }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('day-ring', hidden)).toBeTruthy();
    expect(flat(screen.getByRole('button'))).toMatchObject({ width: 44, minHeight: 44 });
  });
  test('a day to come is only a number', async () => {
    await render(day({ future: true }));
    expect(fills()).toEqual([]);
    expect(flat(screen.getByText('29')).color).toBe(light.ink);
  });
  test('in dark mode the number still stands on something light enough', async () => {
    jest.spyOn(RN, 'useColorScheme').mockReturnValue('dark');
    await render(day({ you: true }));
    expect(fills()).toEqual([you, processed(dark.dayEmpty)]);
    expect(flat(screen.getByText('29')).color).toBe(dark.onFill);
  });
});
