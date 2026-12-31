// Draws the tab bar's icons from the paths in src/ui/Icon.tsx: `node apps/mobile/scripts/tab-icons.mjs`.
// The system tab bar takes pictures only. It colours them itself, so black is enough.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(join(root, 'src/ui/Icon.tsx'), 'utf8');
const listed = (name) => [...(source.match(new RegExp(`^  ${name}: (\\[.*\\]),$`, 'm'))?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
const circles = (name) => [...source.matchAll(new RegExp(`^  ${name}: \\[(\\{.*\\})\\],$`, 'gm'))].flatMap((m) =>
  [...m[1].matchAll(/cx: ([\d.]+), cy: ([\d.]+), r: ([\d.]+)/g)].map(([, cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`));

const browser = await chromium.launch();
for (const name of ['today', 'dream', 'jar', 'us']) {
  const shapes = [...listed(name).map((d) => `<path d="${d}"/>`), ...circles(name)];
  if (shapes.length === 0) throw new Error(`No icon called ${name}`);
  for (const scale of [1, 2, 3]) {
    const page = await browser.newPage({ viewport: { width: 26, height: 26 }, deviceScaleFactor: scale });
    await page.setContent(`<body style="margin:0"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block">${shapes.join('')}</svg>`);
    await page.screenshot({ path: join(root, `assets/images/tabs/${name}${scale === 1 ? '' : `@${scale}x`}.png`), omitBackground: true });
    await page.close();
  }
}
await browser.close();
