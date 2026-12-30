# Pact D1: Components and Gallery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build every component in `design.md` section 4, tested, and show them all in one development-only gallery, so that D2 to D6 only put screens together.

**Architecture:** One file per component in `apps/mobile/src/ui/`, all reading `theme.ts`. Geometry (rings, path, photo bounds, carousel stops) lives in plain functions beside the components, so it is tested as numbers. Shapes are SVG. Motion runs on the UI thread with Reanimated; gestures come from Gesture Handler. Components take plain props and never fetch; only the gallery uses them in D1.

**Tech Stack:** Expo SDK 58, React Native 0.88, `react-native-svg`, `react-native-reanimated`, `react-native-worklets`, `react-native-gesture-handler`, `expo-haptics`, `expo-image`, `@expo/ui`, jest-expo, Testing Library.

**Spec:** `design.md` sections 2, 4, 8 and 11 (D1); `PROJECT_STRUCTURE.md`. Boards: `D-Today`, `D-Habit-1`, `D-Dream`, `D-DreamDark`, `D-DreamNew-1b`, `D-DreamNew-2`, `D-DreamEdit`, `D-Jar`, `D-Calendar`. Read them live and never write to the canvas. Skills: `expo-native-ui`, `expo-animation`, `expo-ui`.

## Global Constraints

- iOS first; Android uses the same layout. Light and dark follow the phone.
- Everything must run in Expo Go for SDK 58.
- App text is English only and lives in `src/copy.ts`; its banned-word test covers it. Components contain no words of their own.
- Text contrast at least 4.5:1, or 3:1 for text of 24 and up. Only the pairs in `textPairs`.
- Touch targets at least 44 by 44. Every hold has a tap or screen-reader alternative.
- Text scales with the system size. No fixed height on anything that holds text, only `minHeight`.
- Motion: only `transform` and `opacity`; `.get()` / `.set()`; `scheduleOnRN`, not `runOnJS`; no `setState` per frame; every animation has its Reduce Motion form from `design.md` 2.6.
- One haptic per action, in the same frame as the change it belongs to. The light ticks during a hold are the one exception, because `design.md` asks for them.
- No colour, font size or font family outside `theme.ts` and `src/ui/art/`.
- `src/ui.tsx` and the screens that use it stay until D2. Import new components by their own path (`'../src/ui/Seal'`).
- Work on `claude/vibrant-keller-fhqa5y`. Don't push to `main`.

## Checked before writing this plan

Tried in a throwaway copy of the project:

- **A plain install gives two copies of three native packages.** `expo-router` already pulls in Reanimated 4.8.1, Worklets 0.14.1 and Gesture Handler 3.5.1; SDK 58 and Expo Go want 4.7.1, 0.13.0 and 3.3. Two copies can crash the app at launch. Root `overrides` plus dropping the three old entries from `package-lock.json` leaves one copy of each.
- Reanimated needs its own jest resolver, and Worklets one small mock. With those, all 129 mobile tests still pass, and `tsc` and the iOS export are clean.
- `fireGestureHandler` always completes a gesture, so it can't play an early release. The tests call the gesture's own callbacks and check its settings instead.
- Along the board's Dream curve, the two closest of 4 to 12 steps are 47 points apart at 390 wide.

## How the Expo skills apply

| Skill's rule | Here |
| --- | --- |
| Native controls from `@expo/ui` | `Slider` in `PhotoFrame` |
| `Switch` from `@expo/ui` | Not followed. It has no colour setting without separate iOS and Android files. React Native's `Switch` is the same system control and takes our amber |
| `BottomSheet` from `@expo/ui` | Not followed. Sheets become routes with `presentation: 'formSheet'`, also a real system sheet, which can hold our own components. `Sheet` here is only what is inside: title, close button, scrolling content |
| SF Symbols | Not followed. The boards draw their own line icons, and those work on Android too |
| `boxShadow`, `borderCurve`, `process.env.EXPO_OS`, tabular numbers | Followed |
| Press feedback `scale: 0.97`, 100 to 150 ms; rows change background instead | Followed |
| Never ease-in; never from `scale(0)` | Followed: the wipe eases in and out and starts at the seal's own size, where the board starts from nothing |
| System tab bar | D2, with the tabs themselves |

## Decisions the spec leaves open

1. **`HoldSeal` children are a function of tone,** `(tone) => ReactNode`, drawn once in `ink` and once in `onFill` inside the rising fill. That is how the text changes colour exactly where the amber covers it.
2. **The carousel is a native horizontal scroll with stops,** not a hand-made drag. It feels like the rest of the phone, and a sideways move cancels the hold by itself. The slide after a swipe is the system's; 0.35 s stays the target for how it feels.
3. **One curve for every Dream.** `D-Dream` places its 8 steps by hand; `D-DreamNew-2` spreads 4 to 12 along the same curve. We use the second everywhere.
4. **Step seals look the same in both modes.** In `D-DreamDark` the waiting numbers turn light grey on cream, too faint to read. They keep the light mode's `muted`.
5. **A week with a target of 1** is drawn as one nearly full circle. The board's own drawing code can't show an arc over half a circle.
6. **Photo position** uses the API's units: `x`, `y` are the centre from 0 to 1, `zoom` from 1 to 4. The photo can never leave part of the frame empty.
7. **Art** (Lisbon, the four postcards, favour pictures, night colours) is copied from the boards into `src/ui/art/` as SVG. An unknown picture name shows a plain amber seal, so a new server value can't break the app.
8. **The gallery** is `/dev/gallery`. In a release build it redirects to `/`. The root guard lets `dev` through in development only, so it opens without signing in.

## Review Focus

1. Long names and large text: a 40-letter habit name in a seal and a row, or a 60-letter Dream name on a card, must not be cut off or overlap. (Tasks 4, 6)
2. Two holds in quick succession, or the seal disappearing mid-hold: `onDone` at most once per hold, never after unmount. (Task 3)
3. More check-ins than the target ("4 of 3"): the ring is full and nothing breaks. (Task 5)
4. The list of habits shrinks while the last one is showing: the carousel moves to one that exists. (Task 4)
5. A tall or wide photo at the edge of its zoom: no empty strip in the frame. (Task 6)

---

### Task 1: Packages, seal, face, text and icons

**Files:**
- Modify: `package.json`, `package-lock.json`, `apps/mobile/package.json`, `apps/mobile/jest.setup.ts`, `apps/mobile/app/_layout.tsx`
- Create in `apps/mobile/src/ui/`: `Seal.tsx`, `Face.tsx`, `Text.tsx`, `Icon.tsx`
- Test: `apps/mobile/__tests__/ui/basics.test.tsx`, `__tests__/packages.test.ts`

**Interfaces, produced:**

```ts
type SealFill = 'white' | 'you' | 'partner' | 'dark' | 'next' | 'ahead';
Seal(props: { size: number; fill: SealFill; children?: ReactNode; testID?: string })
Face(props: { who: 'you' | 'partner'; size: 30 | 42 | 76 | 100; mood?: 'smile' | 'big' | 'wink' })
type Tone = 'ink' | 'muted' | 'onDark' | 'onFill' | 'onInk' | 'danger';
Text(props: TextProps & { variant: keyof typeof type; tone?: Tone })          // default 'ink'
type IconName = 'plus' | 'minus' | 'undo' | 'close' | 'back' | 'next' | 'down' | 'check' | 'camera'
  | 'collapse' | 'expand' | 'today' | 'dream' | 'jar' | 'us';
Icon(props: { name: IconName; size?: number; color: string })                 // default 22
```

- [ ] **Step 1: Packages.** Add to the root `package.json`: `"overrides": { "react-native-reanimated": "4.7.1", "react-native-worklets": "0.13.0", "react-native-gesture-handler": "~3.3.0" }`. In `apps/mobile`: the same three at the same versions, `react-native-svg` 15.16.0, `expo-haptics` ~58.0.8, `expo-image` ~58.0.19, `@expo/ui` ~58.1.2. Remove the three packages' entries from `package-lock.json` and `node_modules`, then `npm install`.
- [ ] **Step 2: Test setup.** `jest.resolver` = `react-native-reanimated/jest/resolver.js`. At the top of `jest.setup.ts`:

```ts
require('react-native-gesture-handler/jestSetup');
require('react-native-reanimated').setUpTests();
jest.mock('react-native-worklets', () => ({
  ...jest.requireActual('react-native-worklets'),
  getUIRuntimeHolder: () => ({}),
}));
```

- [ ] **Step 3: Write the failing tests.** `packages.test.ts`: `package-lock.json` holds exactly one entry for each of the three packages. `basics.test.tsx`:

```ts
// Seal: fill and outline by state
['white', surface, none], ['you', 'url(#…)' youFill, none], ['partner', partner, none],
['dark', night, none], ['next', youSoft (light value), solid 4], ['ahead', bg (light value), dashed '8 7']
// two Seals on one screen use different gradient ids
// Face: 'you' defaults to smile, 'partner' to big; marks are onFill in light and dark; hidden from screen readers
// Text: takes family and size from type[variant]; allowFontScaling is not turned off; tone 'muted' is theme.muted
```

- [ ] **Step 4: Run** `npx jest ui/basics packages`. Expected: `packages` passes, `basics` fails with "Cannot find module '../../src/ui/Seal'".
- [ ] **Step 5: Implement.** Face, viewBox 100: eyes `ellipse` cx 37 / 63, cy 45, rx 3.6, ry 4.8; smile `M40 58Q50 67 60 58`; big `M38 56Q50 76 62 56Z` filled; wink replaces the right eye with `M59 45Q63 41 67 45`; stroke 3.4, round. Icons: 24 box, stroke 2.2, round, paths from the boards. Wrap the root layout in `GestureHandlerRootView` with `flex: 1`.
- [ ] **Step 6: Run** the whole mobile suite, `npx tsc --noEmit` and the iOS export, at the same time. Expected: all pass.
- [ ] **Step 7: Commit** `ui: seal, face, text and icons`

### Task 2: Buttons and controls

**Files:** Create `Button.tsx`, `IconButton.tsx`, `Chip.tsx`, `Switch.tsx`, `Segmented.tsx`, `Stepper.tsx`, `usePress.ts`; test `__tests__/ui/controls.test.tsx`

**Interfaces, produced:**

```ts
Button(props: { label: string; kind: 'primary' | 'light' | 'dark' | 'pill'; icon?: IconName; loading?: boolean; disabled?: boolean; onPress: () => void })
IconButton(props: { icon: IconName; label: string; tone?: 'field' | 'surface' | 'ink'; disabled?: boolean; onPress: () => void })
Chip(props: { label: string; selected: boolean; onPress: () => void })
Switch(props: { label: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean })
Segmented<T extends string>(props: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void })
Stepper(props: { label: string; value: number; min: number; max: number; say: (n: number) => string; onChange: (n: number) => void })
usePress(): { pressed style for Animated.View; onPressIn; onPressOut }
```

`primary` is `ink` with `onInk`; `light` is `surface` with `ink`; `dark` is `darkButton` with `onNight`; `pill` is 44 high on `field`. `Stepper` is minus, number, plus, for the 4 to 12 steps. "Repeat, 1 to 7" on `D-Habit-7` is a row of 7 round numbers: export it from the same file as `NumberRow(props: { label; min; max; value; say; onChange })`.

- [ ] **Step 1: Write the failing tests:** a loading button keeps its label for screen readers, reports `busy` and doesn't fire; a disabled one doesn't fire; `IconButton` is at least 44 by 44 and read by its `label`; `Chip` and `Segmented` report `selected`; tapping the selected segment doesn't call `onChange`; `Stepper` stops at `min` and `max`, is `adjustable`, and `increment` / `decrement` work.
- [ ] **Step 2: Run** `npx jest ui/controls`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** Selection haptic in `Segmented`, `Stepper` and `NumberRow` only.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `ui: buttons and controls`

### Task 3: Press and hold, and the wipe

**Files:** Create `HoldSeal.tsx`, `Wipe.tsx`, `NightScreen.tsx`; test `__tests__/ui/hold.test.tsx`

**Interfaces, produced:**

```ts
HoldSeal(props: { size: number; label: string; onDone: () => void; disabled?: boolean; children: (tone: 'ink' | 'onFill') => ReactNode; testID?: string })
Wipe(props: { from: { x: number; y: number }; size: number; onCovered: () => void })
wipeScale(from: { x: number; y: number }, size: number, screen: { width: number; height: number }): number
NightScreen(props: { children: ReactNode })   // `night` with the dot grid
```

- [ ] **Step 1: Write the failing tests**

```ts
const g = () => getByGestureTestId('hold');
// settings: g().config.minDurationMs === motion.hold; g().config.maxDist === motion.holdSlop
// full hold: onBegin, onStart, onFinalize(true) → onDone called once
// early release or a sideways move: onBegin, onFinalize(false) → never called
// screen reader: accessibilityAction 'activate' → called once
// disabled: neither the gesture nor 'activate' calls it
// a second onStart before the first hold is finalized → still once
// unmounted after onBegin → never called
// the copy inside the fill is hidden from screen readers, so the text is found once
// wipeScale: from every corner of 390×844 and 320×568, size * scale covers the farthest corner
// Wipe calls onCovered once; with Reduce Motion it fades and still calls it once
```

- [ ] **Step 2: Run** `npx jest ui/hold`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** `Gesture.LongPress().minDuration(motion.hold).maxDistance(motion.holdSlop)` in `useMemo`. The fill is a clipping box that slides up while its content slides down by the same amount, so only transforms move; linear over 900 ms, drains in 200 ms. The seal grows to 1.06 at the end (none with Reduce Motion). Ticks: `useAnimatedReaction` at 25, 50 and 75%, then medium at 100%. `Wipe` draws each seal at its final size and scales it up to that, so the edge stays sharp; amber 450 ms, then dark 450 ms, success haptic at the start.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `ui: press and hold, and the wipe`

### Task 4: Habits

**Files:** Create `HabitCarousel.tsx`, `HabitRow.tsx`, `carousel.ts`; modify `src/copy.ts` (`copy.habit`); test `__tests__/ui/habits.test.tsx`

**Interfaces, produced:**

```ts
type HabitView = { id: string; name: string; who: string; count: number; target: number; doneToday: boolean; note?: string; waiting?: boolean };
HabitCarousel(props: { habits: HabitView[]; index: number; onIndex: (i: number) => void; onDone: (id: string) => void; onUndo: (id: string) => void })
HabitRow(props: { habit: HabitView; onToggle: (id: string) => void })
carouselStops(count: number, width: number, seal?: number, gap?: number, margin?: number): number[]   // defaults 286, 12, 20
sealSize(width: number): number   // 286, or width - 2 * 20 - 44 on narrower phones
```

`note` is a line such as "Short first week"; `waiting` draws the seal half outlined, for `D-TodayWaiting`.

- [ ] **Step 1: Write the failing tests**

```ts
expect(carouselStops(1, 390)).toEqual([0]);
expect(carouselStops(2, 390)).toEqual([0, 234]);        // 20 + 2*286 + 12 + 20 - 390
expect(carouselStops(3, 390)).toEqual([0, 266, 532]);   // first left, middle centred, last right
// at every stop, for 2 and 3 habits, at widths 320, 375, 390 and 430: at least 24 of a neighbour is visible
// 1 habit: scrollEnabled is false and there are no dots
// only the current seal can be held; tapping a neighbour calls onIndex with its place
// done today: "Done for today" and Undo; Undo calls onUndo(id)
// adjustable, value "Habit 2 of 3"; increment on the last habit does nothing
// index 2, then the list shrinks to 2 → onIndex(1)
// HabitRow: open shows plus and "Mark done: Morning walk"; done shows undo and "Undo: Morning walk", name struck through
// a 40-letter name keeps the row's minHeight at 96 and has no numberOfLines
```

- [ ] **Step 2: Run** `npx jest ui/habits`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** `ScrollView` with `snapToOffsets`, `decelerationRate="fast"` and `disableIntervalMomentum`; `onIndex` and the selection haptic come at the end of the scroll, once per change. Middle stop: centred, kept within 0 and the last. Reduce Motion: tapping a neighbour jumps.
- [ ] **Step 4: Run** again, with `copy`. Expected: PASS.
- [ ] **Step 5: Commit** `ui: habit carousel and rows`

### Task 5: Week ring and day seals

**Files:** Create `WeekRing.tsx`, `DaySeal.tsx`, `arcs.ts`; test `__tests__/ui/week.test.tsx`

**Interfaces, produced:**

```ts
WeekRing(props: { count: number; target: number; size?: number; children?: ReactNode })   // default 260
HalfRing(props: { you: boolean; partner: boolean; size?: number; children?: ReactNode })   // sealing, from D-Habit-9; same file
ringArcs(target: number): { path: string; from: number; to: number }[]   // box 260, radius 118, 3° free at each end
DaySeal(props: { day: number; label: string; you: boolean; partner: boolean; today?: boolean; selected?: boolean; future?: boolean; onPress?: () => void })
```

- [ ] **Step 1: Write the failing tests:** for each target 1 to 7, `ringArcs(target)` has `target` arcs, none overlap, and each covers `360 / target - 6` degrees; target 1 sets SVG's large-arc flag; count 4 of 3 colours 3 arcs; count 0 colours none; reads "1 of 3 this week". `DaySeal`: left half `you`, right half `partner`; neither gives both halves `field`; `future` draws only the number; `selected` adds an outline; reads `label`, for example "Tuesday 29. You: a rest day. Sam: Read 20 pages."
- [ ] **Step 2: Run** `npx jest ui/week`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** Stroke 7, round ends; done `you`, open `#4A4A4A` from the board, added to `theme.ts` as `ringOff`. The day number is `onFill` over a coloured half and `ink` otherwise.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `ui: week ring and day seals`

### Task 6: Dream

**Files:** Create `DreamPath.tsx`, `DreamCard.tsx`, `dreamPath.ts`, `Postcard.tsx`, `StepReceipt.tsx`, `PhotoFrame.tsx`, `photo.ts`, `art/lisbon.tsx`, `art/postcards.tsx`, `art/scenery.ts`; test `__tests__/ui/dream.test.tsx`

**Interfaces, produced:**

```ts
type PhotoSpot = { x: number; y: number; zoom: number };
type Picture = { kind: 'postcard'; postcard: string } | ({ kind: 'photo'; uri: string } & PhotoSpot);
stepSpots(steps: number): { x: number; y: number }[]            // box 390 wide
DreamPath(props: { name: string; steps: number; taken: number; picture: Picture; onStep?: (n: number) => void })
DreamCard(props: { label: string; line: ReactNode; steps: number; taken: number; picture: Picture; onPress: () => void })
Postcard(props: { postcard: string; title: string; caption?: string; selected?: boolean; tilt?: 'left' | 'right'; onPress?: () => void })
StepReceipt(props: { step: number; dates: string; you: string; partner: { name: string; count: string }; best?: string; tilt?: 'left' | 'right' })
PhotoFrame(props: { uri: string; ratio: number } & PhotoSpot & { zoomLabel: string; onChange: (s: PhotoSpot) => void })   // ratio: width / height
clampSpot(s: PhotoSpot, photoRatio: number, frameRatio: number): PhotoSpot
```

`DreamCard`'s "next step" is always `taken + 1`, so it has no separate prop.

- [ ] **Step 1: Write the failing tests**

```ts
// stepSpots(n), n = 4…12: n places; first [62, 582], last [204, 334]; any two at least 44 apart
// DreamPath: steps 1..taken are amber with a tick, taken + 1 is 'next', the rest 'ahead'
// reads "2 of 8 steps taken. Next, step 3."; with all taken, "8 of 8 steps taken."
// both faces stand at the next step, or at the last one when all are taken
// onStep gets the step's number, from 1
// the couple's photo appears in a frame instead of the town; an unknown postcard shows a seal
// dark mode uses the night sky; a photo is unchanged
expect(clampSpot({ x: 0, y: 0, zoom: 1 }, 1, 1)).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
expect(clampSpot({ x: 0, y: 1, zoom: 2 }, 1, 1)).toEqual({ x: 0.25, y: 0.75, zoom: 2 });
expect(clampSpot({ x: 0, y: 0, zoom: 1 }, 2, 1)).toEqual({ x: 0.25, y: 0.5, zoom: 1 });
expect(clampSpot({ x: 0.5, y: 0.5, zoom: 9 }, 1, 1).zoom).toBe(4);
// a 60-letter Dream name wraps on DreamPath, DreamCard and Postcard; no numberOfLines
// PhotoFrame calls onChange once when a drag ends, not on every move
```

- [ ] **Step 2: Run** `npx jest ui/dream`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** Copy the curve's 91 points from `D-DreamNew-2`; step `i` of `n` takes point `round(8 + i / (n - 1) * 82)`. The art scales as one SVG; steps are 34 wide, the next one 40, each with a 44 target. Characters move to a new step with `withTiming`, 600 ms, ease in and out; with Reduce Motion they are simply there. Zooming out clamps again.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `ui: Dream path, card and photo frame`

### Task 7: The sentence

**Files:** Create `Sentence.tsx`, `BlankInput.tsx`; test `__tests__/ui/sentence.test.tsx`

**Interfaces, produced:**

```ts
type SentencePart = { text: string } | { id: string; value: string; placeholder: string };
Sentence(props: { parts: SentencePart[]; active?: string; size?: 'sentence' | 'heading'; onPart?: (id: string) => void })
BlankInput(props: { label: string; value: string; placeholder: string; ideas: string[]; hint?: string; maxLength?: number; canBack: boolean; canNext: boolean; backLabel: string; nextLabel: string; onChange: (v: string) => void; onBack: () => void; onNext: () => void })   // maxLength default TEXT_MAX (40) from @pact/core
```

- [ ] **Step 1: Write the failing tests:** each blank can be tapped and calls `onPart(id)`; an empty blank shows its placeholder, muted while active; without `onPart` it reads as one plain sentence; tapping an idea calls `onChange` with it and marks it selected; the keyboard's "next" calls `onNext` only when `canNext`; a value of 40 letters is kept whole.
- [ ] **Step 2: Run** `npx jest ui/sentence`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** Words are separate items in a wrapping row, so each word of a blank has its own piece of the `promise` underline, 1.5 high, and long blanks wrap between words. The gradient runs across the whole blank. Keeping the bar above the keyboard is the screen's job (D3).
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `ui: fill-in sentence`

### Task 8: Jar, cards and states

**Files:** Create `Jar.tsx`, `MemoryCard.tsx`, `art/favours.tsx`, `Sheet.tsx`, `Toast.tsx`, `Empty.tsx`, `Offline.tsx`; test `__tests__/ui/jar.test.tsx`, `__tests__/ui/states.test.tsx`

**Interfaces, produced:**

```ts
type JarItem = { id: string; text: string; from: 'you' | 'partner' };
Jar(props: { kind: 'todo' | 'done'; items: JarItem[]; open: boolean; label: string; shaking?: boolean; onPress: () => void })
MemoryCard(props: { title: string; line?: string; caption: string; photoUri?: string; art: string; size: 'small' | 'large'; tilt?: 'left' | 'right'; onPress?: () => void })
Sheet(props: { title: string; closeLabel: string; onClose: () => void; children: ReactNode; footer?: ReactNode })
Toast(props: { message: string; onPress?: () => void; onHide: () => void })
Empty(props: { title: string; line: string; action: string; onAction: () => void; art?: ReactNode })
Offline(props: { message: string })
```

- [ ] **Step 1: Write the failing tests:** the open jar is large, the other half its size; at most 6 notes are drawn, and `label` carries the real number; notes from the partner use `partnerSoft`, never `partner`; `MemoryCard` shows the photo if there is one, otherwise its art; `Toast` is announced to screen readers, leaves after 4 s, stays while it can be tapped for a retry, and clears its timer when removed; `Empty` has one button; `Offline` is announced.
- [ ] **Step 2: Run** `npx jest ui/jar ui/states`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** Shake: 9°, -9°, 6°, 0° over 520 ms with one medium haptic; nothing moves with Reduce Motion.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `ui: jar, cards and states`

### Task 9: Gallery and the drift check

**Files:** Create `apps/mobile/app/dev/gallery.tsx`, `app/dev/sheet.tsx`, `src/screens/gallery/index.tsx`; modify `src/routing.ts`, `design.md`, `PROJECT_STRUCTURE.md`; test `__tests__/ui/gallery.test.tsx`, `__tests__/ui/drift.test.ts`, `__tests__/routing.test.ts`

- [ ] **Step 1: Write the failing tests:** the gallery renders in light, dark and with Reduce Motion, with no console errors; every component file in `src/ui/` is used in it; `guardRedirect` returns null for `['dev', 'gallery']` in development and the usual target in a release build; the route redirects to `/` when `__DEV__` is false. `drift.test.ts`: no hex colour, `rgb(`, `fontSize`, `fontFamily` or `fontWeight` in `src/ui/*.tsx` or `src/screens/`, except in `theme.ts` and `art/`.
- [ ] **Step 2: Run** them. Expected: FAIL. Then break one component on purpose with `fontSize: 15`, see `drift` fail, and undo it.
- [ ] **Step 3: Implement.** One scroll with a section per component and its states, working controls, a button that plays the wipe, and one that opens `Sheet` as a `formSheet`. The gallery's sample text stays in its own file, since it never ships.
- [ ] **Step 4: Update the docs.** `design.md` section 4 gets the final props and the decisions above; tick D1's test line. The iPhone line stays open until someone has done it. `PROJECT_STRUCTURE.md` gets the new files.
- [ ] **Step 5: Commit** `ui: variant D components and gallery`

## Final check

- [ ] Core and mobile suites, `npx tsc --noEmit` and the iOS export, at the same time. Expected: all pass, one bundle, four `.ttf` files.
- [ ] Export the gallery for the web, open it in Chromium at 390 wide in light and dark, and compare it with the boards side by side. Send the user the pictures. If a native-only part doesn't draw on the web, say which.
- [ ] Look at the same gallery at 320 wide and with text at 200%.
- [ ] `src/ui.tsx` and the existing screens are unchanged: `git diff --stat origin/main -- apps/mobile/src/ui.tsx 'apps/mobile/app/onboarding' apps/mobile/app/settings.tsx`. Expected: empty.
- [ ] One independent review of the whole branch, then fix what matters.

**Only on a real iPhone:** how the hold feels, the haptics, 120 Hz smoothness, VoiceOver, the largest text and Reduce Motion. The user can open the gallery with Expo Go. Smoothness counts only in a release build.

## Not in D1

- Screens, tabs and the tab bar (D2), the week's date strip and the keyboard bar (D3), the settle-up scenes (D4).
- Moving the old screens to the new components (D2).
