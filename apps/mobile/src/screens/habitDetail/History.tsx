import { View } from 'react-native';
import Svg, { Defs, G, Rect, Text as SvgText } from 'react-native-svg';
import { copy } from '../../copy';
import { sayShortMonth } from '../../dates';
import type { habitGrid } from '../../habitView';
import { weekdayOf } from '../../schedule';
import { AmberFill, unread, useSvgId } from '../../ui/Seal';
import { type, useTheme } from '../../ui/theme';

const WEEKS = 12, STEP = 24, LEFT = 22, TOP = 24, CELL = 20;
const { width, height } = { width: LEFT + WEEKS * STEP, height: TOP + 7 * STEP };

/** A square for each day, a column for each week. Days before it began and days ahead are left out. */
export function History({ grid, done, began, today }: { grid: ReturnType<typeof habitGrid>; done: string[]; began: string; today: string }) {
  const p = useTheme();
  const amber = useSvgId('days');
  const count = done.length;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={copy.habitDetail.grid(count, grid.length)}>
      <Svg width="100%" viewBox={`0 0 ${width} ${height}`} style={{ aspectRatio: width / height }} {...unread}>
        <Defs><AmberFill id={amber} /></Defs>
        {grid[0]!.days.map((d, i) => <SvgText key={d} {...type.small} x={0} y={TOP + i * STEP + 15} fill={p.muted}>{copy.schedule.weekdays[weekdayOf(d)]!.short[0]}</SvgText>)}
        {grid.map((week, i) => (
          <G key={week.days[0]} x={LEFT + i * STEP}>
            {week.month && <SvgText {...type.small} x={0} y={14} fill={p.muted}>{sayShortMonth(week.days[0]!)}</SvgText>}
            {week.days.map((d, j) => d >= began && d <= today && (
              <Rect key={d} testID={done.includes(d) ? 'day-done' : 'day'} y={TOP + j * STEP} width={CELL} height={CELL} rx={7} fill={done.includes(d) ? `url(#${amber})` : p.field} />
            ))}
          </G>
        ))}
      </Svg>
    </View>
  );
}
