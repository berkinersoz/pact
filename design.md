# Pact: Design Plan (UI/UX)

> **For agentic workers:** read this with `product_plan.md`. That file says **what** the app does; this one says **how it looks, feels and flows**, and breaks the UI into build tasks (section 11). To implement a task, use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Approved design:** **Variant D** on the canvas "Pact ana sayfa ve sekmeler": https://claude.ai/artifact/DHaVyoAe35ryhDwKASJW5N (private to the owner). Board names such as `D-Today` point to it. If this file and a D board disagree on looks, the board wins. If they disagree on rules, `product_plan.md` wins. The first screens and variants A, B and C are history.

**Goal:** A calm, simple couples app where a habit is one sentence and one press, the partner never feels like an enforcer, and good weeks visibly carry you both to a Dream.

**Tech:** Expo SDK 58 + Expo Router (`apps/mobile`), React Native `StyleSheet` with tokens, `react-native-svg`, `react-native-reanimated`, `react-native-gesture-handler`, `expo-haptics`, `expo-image`, `expo-image-picker` (already installed), `expo-font`. Tests: jest-expo + React Native Testing Library.

---

## Global constraints

- iOS first. Android uses the same layout with its own back behaviour. Portrait only.
- Boards are drawn at **390 × 844**. Layouts must also work at 375 and 430 wide, and scroll when text is larger.
- UI copy is **English only**, and all of it lives in `apps/mobile/src/copy.ts`.
- **You are always amber. Your partner is always violet.** You come first (left or top). Names or faces repeat the meaning, so colour is never the only cue.
- Tap targets at least 44 × 44. Text contrast at least 4.5:1 (3:1 for text of 24 and up).
- Never show streaks, flames, or anything a partner still has to do as a warning. Red is only for deleting and leaving.
- Banned in all copy: *behind, missed, late, failed, lazy, "still haven't"*, and money or gambling words. The tagline "Bet on each other" is the only exception. For a week that didn't work out, say **"slips"** (about your own week) or **"a slower week"**.
- A check-in is never shown as done until the server has saved it.
- Every press-and-hold has a tap alternative.

---

## 1. Principles

1. **One sentence, one press.** A habit is a sentence you fill in. Doing it is one press.
2. **Today is quiet.** Only your habits and the road to the Dream. Everything else is one tap away.
3. **The app is the referee, the partner is a fan.** The partner's week appears as progress you share, never as a list to police.
4. **Two people, one path.** Both characters walk the same road, and a step needs both of them.
5. **Colour is a moment.** Cream and charcoal most of the time. Amber fills the screen only when something is done.

**Where the feeling comes from**

| Moment | Feeling | How |
| --- | --- | --- |
| Filling the sentence | "This is about who I am" | Large light serif, blanks underlined with an amber-to-violet line |
| Press and hold | A small promise | The seal fills with amber from the bottom, then amber covers the screen and a dark seal grows out of it |
| Habit done | Quiet pride | Dark screen, amber ring, "One more to go" |
| A step | We did this | Both characters move along the path |
| Arriving | The big win | Confetti in amber, violet and white at the end of the path |

---

## 2. Tokens

File: `apps/mobile/src/ui/theme.ts`.

### 2.1 Colour

| Token | Value | Use |
| --- | --- | --- |
| `bg` | `#F9F6F1` | Screen background |
| `surface` | `#FFFFFF` | Cards, seals, chips |
| `field` | `#E9E5DF` | Round icon buttons, switch tracks, segmented controls |
| `line` | `#E6E1DA` | Hairlines and card borders |
| `ink` | `#222222` | Text, primary buttons |
| `muted` | `#6E6964` | Secondary text, only on `bg` or `surface` |
| `you` | `#FFB04A` | Your character and your marks |
| `youFill` | gradient `#FFCC80` → `#FFA235`, top to bottom | Filled seals, the wipe, done days |
| `youSoft` | `#FFDDA6` | Selected chips, undo button, your panels |
| `partner` | `#C452F0` | Partner's character and marks |
| `partnerSoft` | `#EBCBF8` | Partner's panels |
| `promise` | gradient `#FFA735` → `#F08C6E` (55%) → `#C452F0`, left to right | Underlines of the sentence and the keyboard edge |
| `plum` | `#4B3C5E` | Front hill and the Dream card |
| `darkButton` | `#3A3A3A` | Second button on dark screens |
| `onInk` | `#FFFFFF` | Text on a primary button |
| `onFill` | `#222222` | Text and faces on `you`, `youFill` and `partner` |
| `night` | `#222222` | Sealed and done screens, dark in both modes |
| `onNight` | `#FFFFFF` | Text on `night`, `darkButton` and `plum` |
| `danger` | `#B3261E` | Deleting and leaving, nothing else |
| `scrim` | `#222222` at 45% | Behind a sheet |

Scenery (hills, water, sky, town) uses the colours in `D-Dream` and is drawn as SVG, not tokens.

**Contrast, measured**

| Pair | Ratio | Rule |
| --- | --- | --- |
| `ink` on `bg` | 14.8 | Any text |
| `ink` on `you` / darkest `youFill` | 8.8 / 7.9 | Any text. Never white on amber |
| `muted` on `bg` / `surface` | 5.0 / 5.4 | Any text |
| `muted` on `field` | 4.3 | Not allowed; use `ink` |
| `ink` on `partner` | 4.4 | Only faces and text of 24 and up. Small text goes on `partnerSoft` (10.9) |
| white on `ink` / `plum` | 15.9 / 10.0 | Any text |

The small violet favour notes inside the jar on `D-Jar` break the `ink` on `partner` rule. Build them with `partnerSoft`.

**Dark mode** follows the phone's setting. Same names, second value; drawn in `D-TodayDark`, `D-TodayCollapsedDark`, `D-CalendarDark`, `D-HabitDetailDark`, `D-Habit-1Dark`, `D-DreamDark`, `D-JarDark`, `D-UsDark` and `D-Settle-1Dark`. Every other screen takes the same values.

| Token | Dark value | Contrast of text on it (`ink` / `muted`) |
| --- | --- | --- |
| `bg` | `#181614` | 15.9 / 8.1 |
| `surface` | `#2B2825` | 12.9 / 6.5 |
| `field` | `#3D3934` | 10.1 / 5.1 |
| `line` | `#403B36` | |
| `ink` (text and primary buttons) | `#F5F0E8` | |
| `muted` | `#B5ACA1` | |
| `youSoft` | `#4D3B1E` | 9.4 |
| `partnerSoft` | `#4A3155` | 9.9 |
| `plum` | `#271F3D` | |
| `onInk` | `#222222` | |
| `danger` | `#FF8A80` | 7.9 on `bg`, 6.4 on `surface`, 5.0 on `field` |

- `you`, `youFill`, `partner` and `promise` don't change. Text on them, and on a primary button, stays dark (`onFill`, `#222222`). As the fill rises during a hold, the text it covers turns to `onFill`.
- Sealed and done screens stay `#222222` with their dots in both modes.
- The Dream becomes night: violet sky and hills, lit windows. The couple's own photo isn't changed.

### 2.2 Type

Two families, both free: **Newsreader** (light serif, for sentences, names and titles) and **Inter** (everything else).

| Token | Family, weight | Size / line | Use |
| --- | --- | --- | --- |
| `hero` | Newsreader 300 | 52 / 54 | Dream name on the path |
| `display` | Newsreader 300 | 36 / 41 | Habit name in a seal, screen titles, dark screens |
| `sentence` | Newsreader 300 | 30 / 38 | The fill-in sentence, sheet titles |
| `heading` | Newsreader 300 | 26 / 32 | Section titles, habit names in the list |
| `item` | Newsreader 400 | 20 / 26 | Card and postcard titles |
| `body` | Inter 400 / 600 | 16 / 22 | Text, buttons |
| `small` | Inter 400 / 600 | 14 / 20 | Counts, captions |
| `tab` | Inter 600 | 12 / 14 | Tab labels only |

The boards contain a few in-between sizes. Round them to the nearest token. All text scales with the system text size. When the habit name no longer fits a seal, Today switches to the collapsed list.

### 2.3 Space, shape, depth

- Spacing: 4, 8, 12, 16, 20, 24, 32, 48. Side margin **20**.
- Radius: 14 small, 22 pills and round buttons, **28 cards**, 36 sheets.
- Main button: 54 high, fully rounded, `ink` with `onInk` text, full width at the bottom.
- Shadow: warm and soft, `rgba(60,45,25,.13)`, 8 down, 20 blur. Never on dark screens, and none in dark mode, where the card's colour sets it apart.
- Dark screens: `night` with a fine dot grid (dots 1.5 wide, every 11, white at 8.5%).

### 2.4 The seal and the characters

- The **seal** is a circle with a gently scalloped edge. It is Pact's own shape: habit, day mark, step and character all use it. The path data is in every D board; keep it in one file.
- A **character** is a seal with a simple face. Yours smiles, your partner's has an open smile. Sizes 30, 42, 76, 100.
- Seal states: white (to do), filling (press and hold), amber (done), outlined (next), dashed (ahead).

### 2.5 Tab bar

Floating Liquid Glass bar: 66 high, 20 from the sides and bottom, fully rounded. Tabs: Today, Dream, Jar, Us, each with an icon and a label. The selected tab has a soft grey capsule.

- We use the phone's own tab bar everywhere (Expo Router native tabs) with our icons. On iOS 26 and later it is real Liquid Glass and floats as above; on older iOS and Android it is the standard bar of that system.
- Content scrolls under it. Leave 110 free at the end of every scroll.

### 2.6 Motion and haptics

| Event | Motion | Haptic | Reduce Motion |
| --- | --- | --- | --- |
| Press and hold (about 0.9 s) | Seal fills from the bottom and grows slightly. Letting go early drains it | Light ticks, then medium | Fill only |
| Done or sealed | Amber covers the screen (0.45 s), a dark seal grows over it (0.45 s), dark screen | Success | Cross-fade |
| Swipe between habits | Slide, 0.35 s | Selection | Instant |
| Collapse / Expand | Seals settle into rows | None | Instant |
| Step taken | Characters walk to the next step, the step turns amber | Success | They appear there |
| Shake out a memory | Jar shakes, a card rises | Medium | Card fades in |
| Favour done | The note moves to the other jar | Success | Instant |

A sideways move of more than 10 during a hold cancels the hold.

---

## 3. Voice

- Short, warm, sentence case. Talk about the week, not the person.
- Use the partner's name, and "they" for them.
- Numbers are plain: "1 of 3 this week", "2 of 8 steps".
- Every empty screen says what to do next and has one button.
- Errors say what happened and what to do: "Couldn't save. Tap to try again."

---

## 4. Components (`apps/mobile/src/ui/`)

| Component | Props | Notes |
| --- | --- | --- |
| `Seal` | `{ size; fill: 'white' \| 'you' \| 'partner' \| 'dark' \| 'next' \| 'ahead'; children? }` | The one scalloped shape |
| `Face` | `{ who: 'you' \| 'partner'; size: 30 \| 42 \| 76 \| 100; mood?: 'smile' \| 'big' \| 'wink' }` |  |
| `Text` | `{ variant; tone?: 'ink' \| 'muted' \| 'onDark' \| 'onFill' \| 'onInk' \| 'danger' }` | The only way to render text |
| `Icon` | `{ name; size?; color }` | The boards' line icons. Never the only label |
| `Button` | `{ label; kind: 'primary' \| 'light' \| 'dark' \| 'pill'; on?; icon?; loading?; disabled?; a11yLabel?; onPress }` | `on` is a pill's colour |
| `IconButton` | `{ icon; label; tone?: 'field' \| 'surface' \| 'ink' \| 'youSoft'; disabled?; onPress }` | 44 round, `label` is required |
| `HoldSeal` | `{ size; label; onDone; disabled?; children: (tone) => ReactNode }` | Press and hold. Its content is drawn in `ink` and, where the amber has risen, in `onFill`. A screen-reader activation counts as a full hold |
| `Wipe` | `{ from: {x,y}; size; onCovered }` | Amber, then dark; a fade with Reduce Motion |
| `NightScreen` | `{ children }` | The always-dark ground with fine dots |
| `HabitCarousel` | `{ habits; index; onIndex; onDone; onUndo; onTakeBack? }` | Seals of 286, gap 12, next one always peeking; dots below. Use the list instead when `sealsFit(window)` is false |
| `HabitRow` | `{ habit; onToggle }` | 96 high or more, **+** when open, undo when done |
| `DreamCard` | `{ label; line; steps; taken; picture; onPress }` | Landscape with path, all steps, both characters, one line of text |
| `DreamPath` | `{ name; steps; taken; picture; onStep? }` | Places 4 to 12 steps evenly along one curve |
| `Sentence` | `{ parts; active?; size?; onPart? }` | The fill-in sentence with `promise` underlines. Without `onPart` it is only read |
| `BlankInput` | `{ label; value; placeholder; hint?; autoFocus?; maxLength?; canBack; canNext; backLabel; nextLabel; onChange; onBack; onNext }` | Above the system keyboard. The ideas stand on the page |
| `SealPromise` | `{ title; heading; what; cue; identity; who; problem; onSeal; onCovered; onBack?; onClose; children?; aside? }` | A whole screen: hold the seal, or **Tap instead**, then the `Wipe` |
| `RepeatField`, `ReminderField`, `FavourPicker` | `{ value; onChange; ... }` | The settings of a habit, the same in every form |
| `ChoicePair` | `{ label; yours; theirs; partner; value; onChange }` | Two versions side by side |
| `Bubble`, `AmberCard`, `LinkButton`, `Pair` | | A partner's line, words on amber, a quiet button, both faces |
| `Chip`, `Switch`, `Segmented` | standard | Selected: `youSoft` chip, amber switch |
| `Stepper`, `NumberRow` | `{ label; value; min; max; say; onChange }` | `Stepper` also takes `less` and `more`, the words for its two buttons |
| `WeekRing`, `HalfRing` | `{ count; target; label; size?; children? }`, `{ you; partner; size?; children? }` | One arc per time in the week; one half each |
| `DaySeal` | `{ day; label; you; partner; selected?; future?; onPress? }` | Left half you, right half partner |
| `Jar` | `{ kind: 'todo' \| 'done'; items; open; label; shaking?; onPress }` | The open jar is large. Draws six things at most, so `label` says how many there are. `Shelf` goes behind both jars |
| `MemoryCard` | `{ title; line?; caption; photoUri?; art; size: 'small' \| 'large'; tilt?; onPress? }` | `art` comes from `artFor(text)` |
| `StepReceipt` | `{ step; dates; you; partner; best?; tilt? }` |  |
| `Postcard` | `{ postcard; title; caption?; selected?; tilt?; onPress? }` | As wide as its column |
| `PhotoFrame` | `{ uri; x; y; zoom; zoomLabel; onChange }` | Drag to place, slider to zoom. `x`, `y` are the centre from 0 to 1, `zoom` from 1 to 4; the photo always fills the frame |
| `Sheet` | `{ title; closeLabel; onClose; children; footer? }` | The inside of a route with `presentation: 'formSheet'` |
| `Toast` | `{ message; onPress?; onHide }` | Leaves after 4 seconds, or stays while it can be tapped to try again |
| `Empty`, `Offline` | `{ title; line; action; onAction; art? }`, `{ message }` |  |

How they behave where the boards leave it open:

- A **picture** is `{ kind: 'postcard', postcard }` or `{ kind: 'photo', uri, x, y, zoom }`. The landscape is the same for every Dream; a postcard is what stands across the river, a photo stands there in a frame. A name this version doesn't know shows a plain seal.
- Things on paper (step numbers, notes in the Jar, favour pictures) keep their light colours in dark mode.
- Favours that are done lie in the Jar as pictures on a seal in the giver's colour.
- A seal can't grow, so its words don't grow with the phone's text size; the more there is to say, the smaller the name. Below 360 points wide or above 1.2 times the text size, habits show as rows.
- iOS has no live regions: `Toast` and `Offline` speak their message themselves (`useAnnounce`).
- Two cards side by side become one column when the text is large. The screen decides that.
- Art and its colours live in `src/ui/art/`, copied from the boards. Everything else reads `theme.ts`; a test checks it.
- See them all at `/dev/gallery`, in development builds only.

Screens are built only from these.

---

## 5. Screens

### 5.1 Today · `D-Today`, `D-TodayCollapsed`

Top to bottom: both faces (open Us) and **New habit**; the seven dates with today in a dark pill; "Your habits" with **Collapse**; the habits; the Dream card; the tab bar.

- **Side by side (default):** the current habit is a 286 seal with "1 of 3 this week", its name, "so that I can become", who, and "Press and hold when done". Swipe, or tap the neighbour, to move. The first is aligned left, the last right, the middle one centred.
- **Collapsed:** one row per habit with **+**. One tap marks it done, and the same place undoes it. The button now says **Expand**. Remember the choice on the device.
- **Done today:** the seal is amber with "Done for today" and **Undo**.
- **Dream card:** "Two good weeks and you both take **step 3** to Lisbon." Steps taken have a tick, the next one glows, and the picture stands at the end of the path. With the couple's own photo, show it as a small framed picture there.
- Tap today or an earlier date to fill in that day (`D-DayEdit`). From D6 on a date opens the calendar, with **Fill in this day** inside. While last week isn't settled, one line under the dates opens it: "Last week is open until Monday at 12:00".
- A short tap on a seal, or on a row's words, opens habit details. A screen reader has it as a second action, "Details".
- **A habit's name** is its first blank with a capital: "Read 10 pages". Totals say "check-ins".
- **The count stops at the target.** A fourth of three still says "3 of 3", with "One more than you promised."
- **The Dream line's "two good weeks"** are yours and your partner's. Once one of you has kept every counting habit it says "One more good week"; once both have, "Step 3 is yours at settle-up on Sunday".
- **With three habits** New habit stays and says "Three habits at a time. End one to make room."
- What your partner asks is one violet card, oldest first, with "2 more after this". A resting habit is a seal at the end of the row and takes none of the three places.
- Other cases are in product_plan 5.2. Each is one line or one seal; never add a new section to Today.

### 5.2 Habit done · `D-TodayDone`

Dark screen: habit name, `WeekRing` with the count in the middle, a line ("One more to go", "Two more to go", "Your week is kept"), "2 of 3 this week. Sam can see it too.", the seven days, **Back to Today**, **View habit details**. The **+** in the collapsed list skips this screen. The amber and this screen are one transparent route over the tab bar. If saving fails it closes and the toast shows.

### 5.3 New habit · `D-Habit-1` to `D-Habit-9`

1. **The sentence:** "I will *habit*, *time or place* so that I can become *type of person I want to be*". Button: Define your habit.
2. **Four blanks**, one at a time, above the keyboard, with ideas to tap and back / next arrows:

| Blank | Title | Question |
| --- | --- | --- |
| What | Define your habit | What is your habit? Think small and specific. |
| When or where | Get specific | What does it come right after? |
| Who | Ground it in an identity | The goal is not to read a book. The goal is to become a reader. |
| Favour | A favour for Sam | What goes in the Jar if you do not reach your week? |

3. **Read it back:** the whole promise, and "There it is. Read it once more. Does it feel exciting and easy to keep?"
4. **Settings:** Repeat 1 to 7 ("4x a week, any days"), Reminder with a time, Counts toward {Dream}, If the week slips (Change).
5. **Make it a promise:** press and hold the seal, or "Tap instead".
6. **Your half is sealed:** half the ring is amber, the other half waits in violet. "Sam seals the other half. Then it belongs to your week together."

Use the system keyboard; the keyboard on the board is only a drawing. The line about the reader is for reading habits: use "The goal is not the habit. The goal is who you become." for the rest. Closing a half-filled sentence keeps it as a draft: one on the phone for each person, until the habit is made. If the answer to the seal gets lost, trying again looks for the habit first and sends only what changed since. The reminder starts at the person's own reminder time; reminders are sent from D5 on.

### 5.4 Calendar · `D-Calendar`

Panel over Today: month name, arrows, close; **Both / You / Sam**; days as `DaySeal`; an amber band on weeks that earned a step, with the step number at the end; below, the chosen day and what each of you did. A day without a check-in is "A rest day". Future days are plain numbers.

### 5.5 Habit details · `D-HabitDetail`

The sentence, times a week, total check-ins since the start with a history grid, this week, weeks kept, and the favour with **Open Jar**. The board also shows a note from Sam. Notes belong to Cheers, which is on hold (product_plan 4.2), so leave that card out of the first release. **See your weeks together** comes in D6. The grid starts with the week the habit began and shows 12 weeks at most. A change that waits for your partner has a violet card with **Keep it as it was**.

### 5.6 Dream · `D-Dream`, `D-DreamFull`, `D-DreamList`, `D-DreamOld`, `D-DreamPhoto`

- **Top left, "Dream 2":** opens **Your dreams**: the current one, the ones you reached, and "Save the next dream". This is the only way to past dreams; there is no album. On this sheet, keep the panel above the tab bar.
- **Top right:** Edit dream.
- **The path:** name, picture at the end, numbered steps, both characters at the next step. Tapping a step shows its week in the steps card.
- **2 of 8 steps**, with the earliest arrival.
- **Before it starts:** a saved Dream, one that waits for your partner, or theirs that waits for you has its own card here. **Take it back** is only for whoever sent it, and asks first.
- **To take step 3:** two panels, yours and your partner's, with the habits that count and a bar each. **Change habits** edits only your own.
- **Steps you took:** a receipt per step with the week, both counts and the best moment.
- **How it works:** one good week is one step; a slower week costs nothing; both of you count.
- **A past dream:** the same path fully walked, with steps, weeks, arrival date and best moments.

### 5.7 New dream · `D-DreamNew-1` to `D-DreamNew-4`

1. **What are you two walking towards?** A name, then **Use your own photo** first, then postcards. A photo is placed in a frame by dragging and zooming (`-1b`). "Only you and Sam see it."
2. **How many steps away is it?** The path redraws as the number changes. Minus, plus, and shortcuts: Short 4, Steady 8, Big 12. Shows the earliest arrival.
3. **What will get you there?** Tick your habits or make a **New habit for this dream** (`-3b`). Sam picks their own.
4. **Ready to set off?** A summary with both names. **Sign and send to Sam**. Sam can say yes or suggest changes (section 6).

A couple without habits skips step 3 and picks them later on the Dream tab. **New habit for this dream** opens 5.3 and comes back to this step. It is gone once you have three habits.

### 5.8 Jar · `D-Jar`, `D-JarDone`, `D-JarMemory`

- Two jars on a shelf: **To do** and **Done**. The chosen one is large; tapping the other swaps them. A segmented control does the same with counts.
- **To do:** "Owed to you" with a **Done** button, and "You owe", where Sam marks it done.
- **Done:** picture cards of past favours and **Shake out a memory**, which brings one card forward with **Another one** and **Back in the jar**.
- **Favour menu** (top right): "Both said yes", "Waiting for Sam", add your own.

### 5.9 Us · `D-Us`

Both characters and names, "Playing together since October", **How did this week feel?** (opens at settle-up), Our weeks, Settings (settle-up time, my reminder, notifications, account).

### 5.10 How the week felt · `D-Reflection`

Two large characters that move closer or apart with the answer, the word (Heavy, Bumpy, Steady, Warm, Wonderful), five buttons, a background that warms with it, and "Sam sees your answer once you have both answered."

---

## 6. Supporting screens

| Screen | Board | Notes |
| --- | --- | --- |
| Sign in, code | `D-SignIn`, `D-SignInCode` | Email, then six numbers. The phone's one-time-code autofill fills the boxes |
| About you | `D-PairYou` | Name, settle-up day and time |
| Invite, join, paired | `D-PairInvite`, `D-PairJoin`, `D-Paired` | Half a ring until the partner joins. Invite problems appear under the code |
| On your own, Today | `D-SoloEmpty`, `D-TodaySolo` | From **Start on my own for now** on `D-PairInvite`. An outlined character stands in for the partner. Seals are half outlined and can be held; the violet invite card takes the Dream card's place |
| On your own, new habit | `D-Solo-1` to `D-Solo-4` | The flow in 5.3 with three blanks: no favour and no Dream switch |
| The partner joins | `D-PartnerHere`, `D-TodayAsking` | After `D-Paired`, only when there are habits to show. One favour for each habit, then **Send to Sam**. Check-ins go on while waiting. Closed early, a violet card on Today leads back. Each habit starts with a different favour you both said yes to |
| Favour menu | the panel in `D-Jar` | A sheet with four parts: **Sam said yes** (yours to answer), **Both said yes**, **Waiting for Sam**, **Ideas**. Taking one off asks first |
| On your own, other tabs | `D-SoloDream`, `D-SoloJar`, `D-SoloUs` | A Dream can be prepared, the Jar waits for two, and Us keeps the settings. After a partner left, Us says "Sam has left Pact. Your history is safe." |
| Waiting for a seal | `D-TodayWaiting` | Your unsealed habit is half outlined with **Take it back**. A partner's new habit is a violet card above the habits |
| Seal the partner's habit | `D-SealAsk`, `D-SealDone` | Same press and hold as your own. **Suggest a change** is the only other answer; there is no "no" |
| Suggest a change to a habit | `D-HabitSuggest`, `D-HabitSent` | How often, when, favour and a line. What and who can't be changed. With nothing changed, the button reads **Seal it as it is** |
| Answer a suggestion | `D-TodaySuggested`, `D-HabitReply`, `D-HabitAgreed` | One row for each change, "Yours" beside "Sam's", Sam's chosen at first. All Sam's: **Seal it with Sam's idea**. Any of yours: **Send back to Sam** |
| A resting habit | `D-HabitRest` | After 7 days without both halves. Ask again, change it, or let it go |
| Edit or end a habit | `D-HabitEdit`, `D-HabitEnd` | Opens from **Edit** on habit details. Words, reminder and Dream switch hold at once; a new target or favour goes to the partner first. One button does both |
| An earlier day | `D-DayEdit` | Opens from **Fill in this day** in the calendar, shown for earlier days of the open week only |
| Past weeks | `D-Weeks`, `D-Week`, `D-WeekSlow` | From **See all** on Us. Grouped by Dream, with the step number or a dashed seal for a slower week. A week shows both feelings and best moments, the habits, and what went in the Jar |
| The partner's habits | `D-SamHabit` | From the partner's name on the Dream tab. The same facts as your own habit, in violet, to read only |
| Add a photo | `D-AddPhoto` | From the camera button on a done habit |
| A Dream from the partner | `D-DreamAsk`, `D-DreamAgreed` | **Say yes** or **Suggest changes**. After a yes, each partner picks their own habits |
| Suggest changes to a Dream | `D-DreamSuggest`, `D-DreamSent` | Name, picture, steps and a line. Earliest arrival follows the number |
| Answer a Dream suggestion | `D-DreamReply` | Same rows as `D-HabitReply`, with a picture row when the picture changed |
| Edit dream | `D-DreamEdit` | Name and picture change right away. A new number needs the partner |
| Settle-up open | `D-TodaySettle` | Amber card above the habits |
| Settle-up | `D-Settle-1` to `D-Settle-4` | Habits kept, favours for the Jar, how it felt with a best moment, then waiting for the partner. Skip the Jar part when nothing slipped |
| After settle-up | `D-Step`, `D-StepRest` | A step, or a slower week in the same calm scene |
| Arriving | `D-Arrive` | Shown instead of `D-Step` on the last step |
| Keep the memory | `D-JarKeep` | After the receiver marks a favour done. Photo and line are both optional |
| Settings | `D-SetSchedule`, `D-SetNotify`, `D-SetAccount`, `D-SetLeave`, `D-SetDelete` | Opened from the rows on Us; there is no separate Settings page. Settle times are on quarter hours and a change holds from the next week. Leaving and deleting are sheets; deleting needs the word DELETE |
| Empty, loading, offline | `D-TodayEmpty`, `D-TodayLoading`, `D-TodayOffline`, `D-DreamEmpty`, `D-JarEmpty`, `D-UsEmpty` | Dream, Jar and Us use the loading and offline patterns from Today |

`D-Settle-3` replaces `D-Reflection`: use its layout, and keep the characters that move closer or apart from 5.10.

---

## 7. Navigation

```
(auth)   sign-in
(pair)   name and schedule → invite | join → paired → dream/new
         or start alone → today
(tabs)   today | dream | jar | us
over     habit/new      full screen, own steps
         habit/[id]     details; habit/edit
         habit/done     the amber and the dark screen after a check-in
         habit/answer   your partner's promise, idea or change
         habit/show     your habits for a new partner
         habit/photo    a photo for a check-in
         habit/rest     and habit/end: sheets
         day/[date]     sheet: fill in a day
         calendar       panel over Today
         dream/new      full screen, own steps
         dream/answer   your partner's Dream, or their idea for yours
         dream/edit     and dream/suggest
         dream/list     sheet: your dreams
         dream/counting sheet: your habits that count
         dream/[id]     a past dream
         settle/[week]  full screen
         favours        sheet from the Jar
         settings/...   schedule, notifications, account; leave and delete are sheets
```

| Journey | Limit |
| --- | --- |
| Check in | 1 press on Today, or 1 tap when collapsed |
| Another habit | 1 swipe |
| New habit from ideas | 4 ideas + settings + 1 press |
| Mark a favour done | 2 taps from any tab |
| Past dreams | 2 taps from the Dream tab |

Notifications open the matching screen: habit and pace → Today at that habit; seal request → that habit; Dream request → that Dream; settle-up → settle-up.

**Two phones side by side.** While you wait for each other (to join, to send a Dream, to answer one) the app looks every 15 seconds. Otherwise it reads again when you change tabs or come back. Saving a Dream looks first at what your partner did: what you left alone stays theirs, and if you both changed the same thing, theirs is shown before anything is sent.

---

## 8. Accessibility

- `HoldSeal` is a button for VoiceOver: "Morning walk, 1 of 3 this week. Double-tap when done."
- The carousel is adjustable: swipe up or down to change habit, read as "Habit 2 of 3".
- `DaySeal` reads "Tuesday 29. You: a rest day. Sam: Read 20 pages."
- The path reads "2 of 8 steps taken. Next, step 3."
- At the largest text sizes: Today uses the list, the two panels on Dream stack, and every screen scrolls.
- Reduce Motion and Reduce Transparency follow sections 2.5 and 2.6.

---

## 9. States for edge cases (product_plan section 8)

| Case | What the user sees |
| --- | --- |
| Check-in not saved | The seal drains back to white and a toast says "Couldn't save. Tap to try again." |
| Offline | A thin line under the dates: "You're offline. Check-ins need a connection." |
| Habit sealed mid-week | Its count shows the lowered target, with "Short first week" under it |
| Partner hasn't sealed | "Waiting for Sam's half". You can take the habit back |
| Settle schedule changed | Settings shows "From next week: Saturday 10:00" |
| No counting habit | Dream tab: "Pick a habit that counts" in your own panel. In the partner's panel, only their name and "Picking habits" |
| Week became final by itself | "This week settled on Monday at 12:00" (the real time) |
| Device in another timezone | Times carry the couple's city, for example "18:00 in London" |
| Partner left | "Sam has left Pact. Your history is safe." with **Invite someone** |
| Invite problems | Under the code: expired, already used, your own code, or already full, each in one plain sentence |

---

## 10. Files

`PROJECT_STRUCTURE.md` has the whole tree.

```
apps/mobile/src/ui/             new: theme.ts, seal path, the components in section 4
apps/mobile/src/screens/        new: one folder per screen
apps/mobile/src/copy.ts         keep, rewrite to section 3
apps/mobile/app/(tabs)/         today is a placeholder; dream, jar and us are new
apps/mobile/app/dev/gallery.tsx new, development builds only
```

---

## 11. Build tasks

The rules (**M0** in `product_plan.md`) are built. Every task starts with failing tests, ends with passing ones, and is compared with its boards at 390 wide.

### D0: Tokens, fonts, copy rules

**Files:** `src/ui/theme.ts`, `src/ui/seal.ts`, `src/copy.ts`, `app/_layout.tsx`; tests `__tests__/ui/theme.test.ts`, `copy.test.ts`

- [x] Tests: allowed text and background pairs from 2.1 reach 4.5:1; `muted` on `field` and small text on `partner` are not in the allowed list; no string in `copy.ts` contains a banned word.
- [x] Load Newsreader 300 and 400 and Inter 400 and 600 before the first screen shows.
- [x] Commit

### D1: Components and gallery

**Files:** everything in section 4, `app/dev/gallery.tsx`; tests `__tests__/ui/`

- [x] Tests: `HoldSeal` fires once after a full hold, not after an early release or a 10-point sideways move, and once on screen-reader activation; `HabitCarousel` keeps the neighbour visible for 2 and 3 habits and doesn't scroll with 1; `DreamPath` places 4, 8 and 12 steps without overlap; `WeekRing` draws one arc per target from 1 to 7; `HabitRow` switches between + and undo.
- [ ] Check the gallery on an iPhone in light and dark mode, at normal and largest text, and with Reduce Motion.
- [x] Commit `ui: variant D components and gallery`

### D2: Pairing, Dream, favours, settings (M1)

- [x] Tests: each invite problem shows its own sentence; steps stop at 4 and 12 and the earliest arrival follows; own photo keeps its position and zoom; the Dream starts only after both agree; a favour with a money word can't be saved; leaving and deleting ask for confirmation.
- [x] Build 5.6 (path and list), 5.7, the favour menu, and from section 6: sign in to paired, both partner-side Dream screens, settings, the empty Dream and Jar, and the tabs for someone on their own.
- [x] Commit `mobile: pairing, dream, favours and settings`

### D3: New habit and Today (M2)

- [x] Tests: next stays off until a blank is filled; a new favour shows as waiting for the partner; an unsealed habit can't be checked in unless it was started before the partner joined; hold, + and undo change the count by one; a failed save returns to the earlier state with the toast; Collapse is remembered; a fourth habit can't be added; the ring and the line match the count, including "Your week is kept".
- [x] Build 5.1, 5.2, 5.3 and 5.5, and from section 6: starting alone, showing habits to a new partner, waiting, sealing, suggesting and answering, resting, editing, earlier day, photo, and the empty, loading and offline states of Today.
- [x] Commit `mobile: new habit and today`

### D4: Settle-up and Jar (M3)

- [ ] Tests: each slipped habit adds its own favour; the step appears only for a good week; a habit that doesn't count never blocks the step; the partner's feeling is hidden until both have answered; only the receiver sees **Done**; a done favour moves to the other jar and both counts change.
- [ ] Build 5.8 (both jars), 5.10, and from section 6: settle-up, the step, the slower week and keeping a memory.
- [ ] Commit `mobile: settle-up and the jar`

### D5: Notifications (M4)

- [ ] Tests: every message passes the banned-word check; each type opens the screen in section 7; permission is asked once, after the first sealed habit.
- [ ] Commit `mobile: notifications`

### D6: Looking back (M5)

- [ ] Tests: the calendar shows both partners and filters by person; bands appear only on weeks with a step; a past dream shows its own steps, weeks and moments; the memory card never repeats the same favour twice in a row when there are more.
- [ ] Build 5.4, 5.9, past dreams, arriving, memories, and from section 6: past weeks and the partner's habits.
- [ ] Commit `mobile: calendar, past dreams and memories`

---

## 12. Open design questions

1. Is press and hold right for a daily check-in, or does it get slow? Watch how many people stay on the collapsed list.
2. Is the amber wipe too bright in dark mode at night?
3. Violet and amber are clear for most people. Check both with a colour-blindness simulator, especially `DaySeal`.
4. App icon and wordmark: a seal in amber on cream is the working direction.
5. Where do Rescue, Cheers and the other features on hold go, if they return?
