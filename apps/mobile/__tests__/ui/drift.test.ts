import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

const src = join(__dirname, '../../src');
const app = join(__dirname, '../../app');
const files = [
  ...readdirSync(join(src, 'ui')).filter((f) => /\.tsx?$/.test(f) && f !== 'theme.ts' && f !== 'fonts.ts').map((f) => join(src, 'ui', f)),
  ...(readdirSync(join(src, 'screens'), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => join(src, 'screens', f)),
  ...(readdirSync(app, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx')).map((f) => join(app, f)),
];
const own = /#[0-9a-f]{3,8}\b|\brgba?\((?!\$\{)|\bhsla?\(|\bfont(Size|Family|Weight)\b(?=\s*[:=])/i;

test('there are files to check', () => expect(files.length).toBeGreaterThan(30));

// Colours, sizes and fonts live in theme.ts and art/. A component that needs a new one adds it there.
test.each(files.map((f) => [f.slice(src.length - 3), f]))('%s sets no colour or font of its own', (_, file) => {
  const found = readFileSync(file, 'utf8').split('\n').map((line, i) => `${i + 1}: ${line.trim()}`).filter((l) => own.test(l));
  expect(found).toEqual([]);
});

// Spacing in screens comes from the tokens too. A single nudge may stay, with a comment on its line.
const spaced = /\b(margin|padding)\w*\s*:\s*-?[1-9]|\b(row|column)?gap\s*:\s*[1-9]/i;
const screens = files.filter((f) => (f.includes('/screens/') || f.startsWith(app)) && !f.includes('/gallery/'));
test('screens take their spacing from the theme', () => {
  const found = screens.flatMap((f) => readFileSync(f, 'utf8').split('\n').filter((l) => spaced.test(l) && !l.includes('//')).map((l) => `${f.slice(src.length + 1)}: ${l.trim()}`));
  expect(found).toEqual([]);
  expect(['padding: 3', 'rowGap: 10', 'marginTop: -4'].every((l) => spaced.test(l)) && !spaced.test('padding: spacing.lg')).toBe(true);
});
