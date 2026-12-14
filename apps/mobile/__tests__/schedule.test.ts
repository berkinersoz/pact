import { copy } from '../src/copy';
import { formatTime12, fromParts, toParts, WEEKDAYS } from '../src/schedule';

test('formats 24-hour times as 12-hour', () => {
  expect(formatTime12('18:00')).toBe(`6:00 ${copy.schedule.pm}`);
  expect(formatTime12('20:30:00')).toBe('8:30 PM');
  expect(formatTime12('00:15')).toBe('12:15 AM');
  expect(formatTime12('12:00')).toBe('12:00 PM');
  expect(formatTime12('09:45')).toBe('9:45 AM');
});

test('parts round-trip every 15-minute step', () => {
  for (let h = 0; h < 24; h++) {
    for (const m of [0, 15, 30, 45]) {
      const time = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const p = toParts(time);
      expect(fromParts(p.hour12, p.minute, p.pm)).toBe(time);
    }
  }
});

test('weekdays start on Sunday = 0', () => {
  expect(WEEKDAYS[0]?.name).toBe(copy.schedule.weekdays[0].name);
  expect(WEEKDAYS[5]?.name).toBe(copy.schedule.weekdays[5].name);
  expect(WEEKDAYS).toHaveLength(7);
  expect(copy.schedule.weekdays[0].name).toBe('Sunday');
});
