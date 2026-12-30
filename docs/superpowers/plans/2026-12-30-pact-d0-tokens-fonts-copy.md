# Pact D0: Tokens, Fonts and Copy Rules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the app one source for Variant D's colours, type, spacing, shape and motion, load its two font families before the first screen shows, and make banned words a failing test.

**Architecture:** `src/ui/theme.ts` holds every token as plain data plus one hook, `useTheme()`, that picks light or dark. `src/ui/seal.ts` holds the seal's outline. The banned-word check lives in `packages/core`, because notifications (D5) are written on the server and need the same check. No component and no screen redesign: those are D1 and D2.

**Tech Stack:** Expo SDK 58, React Native 0.88, `expo-font`, `@expo-google-fonts/newsreader`, `@expo-google-fonts/inter`, jest-expo, Vitest.

**Spec:** `design.md` sections 2, 3 and 11 (D0). `PROJECT_STRUCTURE.md` for where files go. Skills used: `expo-native-ui`, `expo-design-system`.

## Global Constraints

- iOS first; Android uses the same layout. Dark mode follows the phone.
- App text is English only and lives in `apps/mobile/src/copy.ts`.
- Text contrast at least 4.5:1, or 3:1 for text of 24 and up.
- Banned in all copy: behind, missed, late, failed, lazy, "still haven't", and money or gambling words. The tagline "Bet on each other" is the only exception.
- Everything here must keep working in Expo Go: no config plugin or native module that needs a custom build.
- `src/ui.tsx` and the screens that use it stay as they are until D2. No screen changes its look in D0.
- Work on `claude/vibrant-keller-fhqa5y`. Don't push to `main`.

## How the Expo skills apply

| Skill's rule | Here |
| --- | --- |
| One theme entry point; no literals elsewhere | Followed: `src/ui/theme.ts` |
| Colours from the system's semantic palette | Not followed. The design has its own palette, so we use the skill's pattern for brand colours: light and dark pairs behind a hook. Plain strings also work in Reanimated and SVG, which system colours don't |
| Static font files: weight through `fontFamily`, no `fontWeight` | Followed |
| `boxShadow`, `borderCurve: 'continuous'` | Followed: the shadow token is a `boxShadow` string; `borderCurve` is part of the shape tokens |
| `process.env.EXPO_OS`, `useWindowDimensions`, `contentInsetAdjustmentBehavior` | From D1 on, in new code |
| kebab-case files, `@/` alias, inline styles | Not followed: `PROJECT_STRUCTURE.md` section 5 keeps the project's own conventions |
| Native controls from `@expo/ui`, system tab bar, SF Symbols | Decided in D1 and D2, where the first controls and icons are built |

## Decisions the spec leaves open

1. **Newsreader:** use the static files from `@expo-google-fonts/newsreader`. The boards use the variable font, which adapts its letters to the size. Compared side by side at 26, 36 and 52, the static file looks the same and runs from slightly narrower to about 4% wider.
2. **Extra colour tokens.** In dark mode `ink` turns light, so text on a primary button and the always-dark screens need names of their own: `onInk`, `onFill`, `night`, `onNight`, `scrim`.
3. **Red** is missing from `design.md` 2.1. Light is `#B3261E`, from the board `D-SetDelete`. No board shows it in dark mode; `#FF8A80` is my choice (7.9 on `bg`, 6.4 on `surface`, 5.0 on `field`).
4. **Shadow in dark mode:** none. `D-UsDark` separates cards by colour alone.
5. **Splash screen:** cream or dark `bg` with a plain amber seal, in place of the blue template screen. Its present icon is white and would vanish on cream. The app icon stays an open question (`design.md` section 12).
6. **If a font can't load,** the app opens with the system font instead of staying on the splash screen.

## Review Focus

1. A font fails to load: the app must still open. (Task 2)
2. The phone switches to dark mode while the app is open: colours change without a restart. (Task 1)
3. `useColorScheme` gives no answer: light colours. (Task 1)
4. A banned word inside a harmless one ("latest", "translate", "mistake", "better") must not fail the check; a curly apostrophe in "still haven’t" must not hide it. (Task 3)
5. A banned word in text made by a function, such as "Sam missed…", is caught too. (Task 3)

---

### Task 1: Theme and seal

**Files:**
- Create: `apps/mobile/src/ui/theme.ts`, `apps/mobile/src/ui/seal.ts`
- Test: `apps/mobile/__tests__/ui/theme.test.ts`

**Interfaces, produced in `theme.ts`:**

```ts
export type Palette = { bg: string; surface: string; /* …every row below */ };
export const light: Palette;
export const dark: Palette;
export function useTheme(): Palette;
export const gradients: {
  youFill: { angle: 180; stops: readonly { offset: number; color: string }[] };
  promise: { angle: 90; stops: readonly { offset: number; color: string }[] };
};
export const textPairs: readonly { text: keyof Palette; on: keyof Palette; min: 4.5 | 3 }[];
export const type: Record<'hero' | 'display' | 'sentence' | 'heading' | 'item' | 'body' | 'bodyStrong' | 'small' | 'smallStrong' | 'tab', TextStyle>;
export const spacing: { xs: 4; sm: 8; md: 12; lg: 16; xl: 20; xxl: 24; xxxl: 32; huge: 48 };
export const screenMargin: 20;
export const radius: { small: 14; pill: 22; card: 28; sheet: 36 };
export const curve: { borderCurve: 'continuous' };
export const sizes: { tap: 44; button: 54; tabBar: 66; tabBarClearance: 110 };
export function shadow(p: Palette): string; // a boxShadow value
export const motion: { hold: 900; wipe: 450; seal: 450; swipe: 350; holdSlop: 10 };
```

**In `seal.ts`:** `export const SEAL_BOX = 100;` and `export const SEAL_PATH: string`.

**Colours**

| Token | Light | Dark |
| --- | --- | --- |
| `bg` | `#F9F6F1` | `#181614` |
| `surface` | `#FFFFFF` | `#2B2825` |
| `field` | `#E9E5DF` | `#3D3934` |
| `line` | `#E6E1DA` | `#403B36` |
| `ink` | `#222222` | `#F5F0E8` |
| `onInk` | `#FFFFFF` | `#222222` |
| `muted` | `#6E6964` | `#B5ACA1` |
| `you` | `#FFB04A` | same |
| `youSoft` | `#FFDDA6` | `#4D3B1E` |
| `partner` | `#C452F0` | same |
| `partnerSoft` | `#EBCBF8` | `#4A3155` |
| `onFill` | `#222222` | same |
| `plum` | `#4B3C5E` | `#271F3D` |
| `night` | `#222222` | same |
| `darkButton` | `#3A3A3A` | same |
| `onNight` | `#FFFFFF` | same |
| `danger` | `#B3261E` | `#FF8A80` |
| `scrim` | `rgba(34,34,34,0.45)` | same |

**`textPairs`:** `ink` on `bg`, `surface`, `field`, `youSoft`, `partnerSoft`; `muted` on `bg`, `surface`; `onInk` on `ink`; `onFill` on `you`; `onNight` on `night`, `darkButton`, `plum`; `danger` on `bg`, `surface`, `field`: all 4.5. `onFill` on `partner`: 3.

- [ ] **Step 1: Write the failing test.** `contrast(a, b)` is the WCAG formula, written inside the test file.

```ts
import * as RN from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { SEAL_BOX, SEAL_PATH } from '../../src/ui/seal';
import { dark, gradients, light, shadow, textPairs, type, useTheme } from '../../src/ui/theme';

describe.each([['light', light], ['dark', dark]] as const)('%s', (_name, p) => {
  test.each(textPairs)('$text on $on reaches $min', ({ text, on, min }) => {
    expect(contrast(p[text], p[on])).toBeGreaterThanOrEqual(min);
  });
  test('dark text reads on both ends of the amber fill', () => {
    for (const { color } of gradients.youFill.stops) expect(contrast(p.onFill, color)).toBeGreaterThanOrEqual(4.5);
  });
});

test('pairs that are too faint are not allowed', () => {
  const allowed = (text: string, on: string) => textPairs.find((x) => x.text === text && x.on === on);
  for (const on of ['field', 'youSoft', 'partnerSoft', 'plum']) expect(allowed('muted', on)).toBeUndefined();
  expect(allowed('ink', 'partner')).toBeUndefined();
  expect(allowed('onFill', 'partner')).toMatchObject({ min: 3 });
  expect(contrast(light.muted, light.field)).toBeLessThan(4.5); // why it is left out
});

test('each text style names one loaded font file and no weight', () => {
  const files = ['Newsreader_300Light', 'Newsreader_400Regular', 'Inter_400Regular', 'Inter_600SemiBold'];
  for (const style of Object.values(type)) {
    expect(files).toContain(style.fontFamily);
    expect(style).not.toHaveProperty('fontWeight');
  }
});

test('the theme follows the phone, also while open; no answer means light', async () => {
  const scheme = jest.spyOn(RN, 'useColorScheme').mockReturnValue('light');
  const { result, rerender } = await renderHook(() => useTheme());
  expect(result.current).toBe(light);
  scheme.mockReturnValue('dark');
  await rerender({});
  expect(result.current).toBe(dark);
  scheme.mockReturnValue(null as never);
  await rerender({});
  expect(result.current).toBe(light);
});

test('cards have a shadow in light mode only', () => {
  expect(shadow(light)).toBe('0 8px 20px rgba(60,45,25,0.13)');
  expect(shadow(dark)).toBe('none');
});

test('the seal is one closed outline inside its box', () => {
  expect(SEAL_PATH).toMatch(/^M[^M]*Z$/);
  const numbers = SEAL_PATH.match(/[\d.]+/g)!.map(Number);
  expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...numbers)).toBeLessThanOrEqual(SEAL_BOX);
});
```

If `spyOn` can't replace `useColorScheme` (it is a getter in some versions), mock `react-native/Libraries/Utilities/useColorScheme` instead; the assertions stay.

- [ ] **Step 2:** Run `cd apps/mobile && npx jest ui/theme`. Expected: FAIL, cannot find module `../../src/ui/theme`.
- [ ] **Step 3: Write `theme.ts`** with the values above and:

| Style | `fontFamily` | Size / line |
| --- | --- | --- |
| `hero` | `Newsreader_300Light` | 52 / 54 |
| `display` | `Newsreader_300Light` | 36 / 41 |
| `sentence` | `Newsreader_300Light` | 30 / 38 |
| `heading` | `Newsreader_300Light` | 26 / 32 |
| `item` | `Newsreader_400Regular` | 20 / 26 |
| `body`, `bodyStrong` | `Inter_400Regular`, `Inter_600SemiBold` | 16 / 22 |
| `small`, `smallStrong` | `Inter_400Regular`, `Inter_600SemiBold` | 14 / 20 |
| `tab` | `Inter_600SemiBold` | 12 / 14 |

  The Newsreader styles get `letterSpacing` of −1% of their size, as on the boards. `youFill` stops: `#FFCC80` at 0, `#FFA235` at 1. `promise` stops: `#FFA735` at 0, `#F08C6E` at 0.55, `#C452F0` at 1.

- [ ] **Step 4: Write `seal.ts`.** Every D board uses this path:

```
M44.3 4.2Q50.0 1.1 55.7 4.2Q61.4 7.3 67.9 7.5Q74.4 7.7 77.9 13.2Q81.3 18.7 86.8 22.1Q92.3 25.6 92.5 32.1Q92.7 38.6 95.8 44.3Q98.9 50.0 95.8 55.7Q92.7 61.4 92.5 67.9Q92.3 74.4 86.8 77.9Q81.3 81.3 77.9 86.8Q74.4 92.3 67.9 92.5Q61.4 92.7 55.7 95.8Q50.0 98.9 44.3 95.8Q38.6 92.7 32.1 92.5Q25.6 92.3 22.1 86.8Q18.7 81.3 13.2 77.9Q7.7 74.4 7.5 67.9Q7.3 61.4 4.2 55.7Q1.1 50.0 4.2 44.3Q7.3 38.6 7.5 32.1Q7.7 25.6 13.2 22.1Q18.7 18.7 22.1 13.2Q25.6 7.7 32.1 7.5Q38.6 7.3 44.3 4.2Z
```

- [ ] **Step 5:** Run `npx jest ui/theme && npx tsc --noEmit`. Expected: all pass, no type errors.
- [ ] **Step 6:** Commit `ui: variant D tokens and the seal`.

### Task 2: Fonts and the app's frame

**Files:**
- Modify: `apps/mobile/package.json`, `apps/mobile/app/_layout.tsx`, `apps/mobile/app.json`, `apps/mobile/assets/images/splash-icon.png`
- Create: `apps/mobile/src/ui/fonts.ts`
- Test: `apps/mobile/__tests__/rootLayout.test.tsx`

**Interfaces:**
- Consumes: `useTheme()`, `SEAL_PATH`
- Produces: `useAppFonts(): boolean`, true once the four files are loaded or loading ended with an error

- [ ] **Step 1:** Add `expo-font` `~58.0.12`, `@expo-google-fonts/newsreader` `^0.4.1` and `@expo-google-fonts/inter` `^0.4.3` to `@pact/mobile`, then `npm install` at the root. Expected: `npx jest` still 82 of 82.
- [ ] **Step 2: Write the failing tests** in `rootLayout.test.tsx`, with `expo-font` and `expo-splash-screen` mocked and `mockFonts` defaulting to `[true, null]`:

```tsx
test('the splash screen stays until the fonts are ready', async () => {
  mockFonts = [false, null];
  await renderRouter(routes, { initialUrl: '/' });
  await waitFor(() => expect(screen).toHavePathname('/sign-in'));
  expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
});

test('it goes away once they are, and also when a font cannot load', async () => {
  for (const fonts of [[true, null], [false, new Error('no file')]] as const) {
    jest.mocked(SplashScreen.hideAsync).mockClear();
    mockFonts = fonts;
    await renderRouter(routes, { initialUrl: '/' });
    await waitFor(() => expect(SplashScreen.hideAsync).toHaveBeenCalled());
  }
});

test('loads exactly the four files the design uses', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  expect(Object.keys(jest.mocked(useFonts).mock.calls[0]![0]).sort()).toEqual(
    ['Inter_400Regular', 'Inter_600SemiBold', 'Newsreader_300Light', 'Newsreader_400Regular']);
});
```

- [ ] **Step 3:** Run `npx jest rootLayout`. Expected: the first and third new tests FAIL (the splash hides at once; `useFonts` is never called).
- [ ] **Step 4: Write `fonts.ts`.** Import each file from its own path (`@expo-google-fonts/inter/400Regular`), so the bundle doesn't take every weight. Call `useFonts` from `expo-font`.
- [ ] **Step 5: Change `_layout.tsx`.** `RootLayout` calls `useAppFonts()` and passes the result to `Gate`, which hides the splash screen only when `ready && fontsReady`. The stack gets `contentStyle: { backgroundColor: theme.bg }`, and an effect sets the same colour with `SystemUI.setBackgroundColorAsync`, so no white shows between screens in dark mode.
- [ ] **Step 6: Splash screen.** In `app.json`, set the splash plugin to `"backgroundColor": "#F9F6F1"`, `"dark": { "backgroundColor": "#181614", "image": "./assets/images/splash-icon.png" }`, `"imageWidth": 96`. Replace `splash-icon.png` with the seal in `#FFB04A` on transparent, 512 × 512, drawn from `SEAL_PATH`.
- [ ] **Step 7:** Run `npx jest && npx tsc --noEmit && npx expo export --platform ios --output-dir <scratch>`. Expected: all pass; the export lists exactly four `.ttf` files from the two font packages.
- [ ] **Step 8:** Commit `mobile: load the design's fonts and match the splash screen`.

### Task 3: Copy rules

**Files:**
- Create: `packages/core/src/words.ts`, `packages/core/test/words.test.ts`, `apps/mobile/__tests__/copy.test.ts`
- Modify: `packages/core/src/index.ts`, `apps/mobile/src/copy.ts`, `design.md`, `PROJECT_STRUCTURE.md`

**Interfaces, produced:** `bannedWords(text: string): string[]`, the banned words found, lower case, in order. `MONEY_WORDS` in `presets.ts` stays as it is: it checks favours that people type, which may say "late".

- [ ] **Step 1: Write the failing core test.**

```ts
describe('bannedWords', () => {
  it.each([
    ["You're behind this week", ['behind']], ['Sam missed a day', ['missed']], ['Too LATE', ['late']],
    ['That failed', ['failed']], ['Lazy week', ['lazy']],
    ["You still haven't answered", ["still haven't"]], ['You still haven’t answered', ["still haven't"]],
    ['Bet money on it', ['bet', 'money']], ['Raise the stakes', ['stakes']], ['Gambling for $5', ['gambling', '$']],
    ['Wagers paid in cash', ['wagers', 'cash']],
  ])('%s', (text, found) => expect(bannedWords(text)).toEqual(found));

  it.each(['The latest week', 'Translate', 'By mistake', 'Better together', 'A slower week', 'One habit slips'])(
    'allows %s', (text) => expect(bannedWords(text)).toEqual([]));

  it('every preset favour passes', () => {
    for (const title of FAVOUR_PRESETS) expect(bannedWords(title), title).toEqual([]);
  });
});
```

- [ ] **Step 2:** Run `npm test -w @pact/core`. Expected: FAIL, `bannedWords` is not exported.
- [ ] **Step 3: Write `words.ts`:** whole words, any case, both apostrophes. The list: `behind`, `missed`, `late`, `failed`, `lazy`, `still haven't`, `bet`, `bets`, `betting`, `money`, `cash`, `stake`, `stakes`, `jackpot`, anything starting with `gambl` or `wager`, and `$`.
- [ ] **Step 4:** Run it again. Expected: PASS.
- [ ] **Step 5: Write the failing app test.** `stringsIn(value, path)` walks objects and arrays; a function is called with `'Sam'` for each of its parameters.

```ts
test('no text in the app uses a banned word', () => {
  const found = stringsIn(copy, 'copy')
    .filter(([path]) => path !== 'copy.tagline')
    .flatMap(([path, text]) => bannedWords(text).map((word) => `${path}: ${word}`));
  expect(found).toEqual([]);
});

test('the walk sees plain text, lists and text made by functions', () => {
  const texts = stringsIn({ a: 'one', b: [{ c: 'two' }], d: (n: string) => `${n} missed` }, 'x');
  expect(texts).toEqual([['x.a', 'one'], ['x.b.0.c', 'two'], ['x.d', 'Sam missed']]);
});
```

- [ ] **Step 6:** Run `npx jest copy`. Expected: FAIL with `copy.demo.error: failed`.
- [ ] **Step 7:** Change that text to "Demo sign-in didn't work. Did you run `npm run demo:seed`?" and the comment at the top of `copy.ts` to point at `bannedWords`. Run again. Expected: PASS.
- [ ] **Step 8: Docs.** `design.md` 2.1: add `onInk`, `onFill`, `night`, `onNight`, `danger` and `scrim` with both values, and the dark shadow rule to 2.3; tick D0's boxes. `PROJECT_STRUCTURE.md`: add `ui/fonts.ts` and `packages/core/src/words.ts`.
- [ ] **Step 9: Full check.** Run core tests, `npx jest` and `npx tsc --noEmit`. Expected: all pass. The API is untouched apart from the new core export, so run one API file (`favours`) against the local Supabase. Expected: PASS.
- [ ] **Step 10:** Commit `copy: banned words fail a test`.

## Final check

- [ ] Draw one sheet from the real values in `theme.ts` and `seal.ts` with the four font files: every colour, text style, gradient and the seal, in light and dark. Compare it with `D-Us` and `D-UsDark`, include names such as "Şule", "İpek" and "Łukasz", and send the picture to the user. It isn't committed.
- [ ] `git diff --stat` shows no change in `src/ui.tsx` or any screen other than `_layout.tsx`.

What this can't show: the fonts and splash screen on a real iPhone. That needs the user's phone; the splash screen appears only in a real build, not in Expo Go.

## Not in D0

| Left out | Comes with |
| --- | --- |
| `Text`, `Button`, `Seal`, `Face` and every other component; the gallery | D1 |
| A check that screens contain no colour or font size of their own | D1, with the first files it can check |
| New look for sign-in, pairing, favours and settings; deleting `src/ui.tsx` | D2 |
| App icon | Open question in `design.md` section 12 |
