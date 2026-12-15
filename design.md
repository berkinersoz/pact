# Pact: Design Plan (UI/UX)

> **For agentic workers:** this is the visual and interaction spec that `product_plan.md` leaves out. Read both. `product_plan.md` says **what** the app does; this file says **how it looks, feels and flows**, and breaks the UI into build tasks (section 12). When implementing a task, use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A warm, calm, iOS-native-feeling couples app where checking in takes one tap, the partner never feels like an enforcer, and settle-up feels like a small weekly event.

**Architecture:** One token file (`theme.ts`) feeds a small set of shared components (`src/ui/*`). Every screen is built only from those components, so the look stays consistent and dark mode, Dynamic Type and Reduce Motion work everywhere without per-screen code. All copy lives in `src/copy.ts`.

**Tech Stack:** Expo SDK 58 + Expo Router (from the core-loop plan), React Native `StyleSheet` with tokens, `expo-symbols` (SF Symbols on iOS) with `@expo/vector-icons` Material Symbols fallback on Android, `react-native-reanimated` for motion, `expo-haptics`, `expo-image`, `expo-blur` for tab bar and sheets, jest-expo + React Native Testing Library.

**Spec:** `product_plan.md` (features F1 to F22, screens in section 5, notifications in section 6, edge cases in section 8). Backend and rules: `docs/superpowers/plans/2026-12-14-pact-mvp-core-loop.md`.

**References used:** Apple Human Interface Guidelines (system font, Dynamic Type, SF Symbols, 44pt targets, sheets, tab bars, haptics, materials) and the mobile-app-ui-design skill (60/30/10 colour, 8pt grid, 4 sizes / 2 weights, thumb zone, peak-end rule, designed empty/error/loading/success states).

---

## Global Constraints

- Platform first: **iOS look and behaviour** (HIG). Android uses the same layout with Material equivalents (back button, Roboto, Material Symbols); no separate design.
- Baseline width **375pt** (iPhone SE / mini). Must also look right at 430pt (Pro Max). Portrait only in v1.
- **Light and dark mode** from day one, following the system setting.
- Font: the **system font only** (SF Pro on iOS, Roboto on Android). **4 sizes, 2 weights** (Regular 400, Semibold 600). Numbers use tabular (monospaced) digits.
- Spacing: only values from the 4/8pt scale in section 2.3.
- Tap targets **≥ 44×44pt**. Text contrast **≥ 4.5:1** (≥ 3:1 for icons and 22pt+ text).
- **Dynamic Type** supported up to the AX3 size; layouts wrap, never truncate a habit count or a button label.
- **Reduce Motion** respected: every animation in section 2.6 has a non-moving alternative.
- Red is **never** used to describe a partner or a habit. Red is only for destructive actions (Delete account, Leave couple, Veto).
- Banned in all UI copy, notifications and cheers: *behind, missed, late, failed, lazy, "still haven't"*, and any money or gambling word (*bet money, wager, gamble, $, cash, pay*). Tagline "Bet on each other" is the only exception.
- No streak flames, no "days in a row", no red badges counting what a partner hasn't done.
- The **check-in button** is the most important control in pact states B to D. Nothing else may take fewer taps or sit higher in the thumb zone.
- All copy in `apps/mobile/src/copy.ts`; components never hard-code strings.

## Review Focus

1. **Huge Dynamic Type (AX3) on a 375pt screen.** Habit card stacks title, count and button vertically and stays fully readable; the tab bar labels don't overlap. Test in Task D1 (`HabitCard renders at AX3 without truncating "2 / 3"`).
2. **Offline / failed check-in.** The button never shows a tick that the server didn't confirm; it shows a spinner, then returns to unchecked with "Couldn't save. Tap to retry." Test in Task D3.
3. **Long and odd text** (40-char habit title, 140-char rescue note, emoji, long partner name, RTL-free but non-Latin names). Text wraps to 2 lines max then truncates with an ellipsis, except counts and buttons. Test in Task D1 (`HabitCard wraps a 40-char title to two lines`).
4. **Dark mode and photo proof.** Photos keep their real colours; overlays use a scrim so the text on top stays ≥ 4.5:1 in both modes. Test in Task D3 (`photo thumbnail caption has scrim token in dark mode`).
5. **Week state changes while the screen is open** (settle-up opens at 18:00 while Home is visible, partner signs while I look at State B). Home re-renders into the new state without a restart and without losing an in-progress check-in. Test in Task D3 (`Home moves from State C to D when the clock passes settle_opens_at`).

---

## 1. Design principles

These come from the product research and decide every case this document doesn't cover.

1. **One tap to do the thing.** Checking in is the fastest action in the app. Everything else can take a sheet.
2. **The app is the referee, the partner is the fan.** The partner's area only ever shows warm actions: react, cheer, rescue. It never says "behind". Pace words apply to *your own* habits in reminders; the partner's pace is shown in neutral colours.
3. **Calm during the week, a moment at the end.** Weekdays are quiet and fast. Settle-up and Dream earned are the two **peaks** (peak-end rule) and get the motion, haptics and celebration budget.
4. **Two people, one story.** "Me" and "Partner" each have a fixed colour and position (me left/top, partner right/below) everywhere in the app.
5. **Real over virtual.** No coins or gems. The reward is the Dream, shown as a stamp card that fills up.
6. **Native, not themed.** Use system patterns (large titles, sheets, tab bar, context menus, share sheet, haptics) so the app feels like it belongs on the phone.

### 1.1 Personality

Warm, playful, grown-up. Like a handwritten note on the fridge, not a gym leaderboard. Visual motifs: **the stamp** (a round, slightly textured seal) and **the pact card** (a rounded card with two signatures).

### 1.2 Emotional map (peak-end)

| Moment | Feeling we want | How |
| --- | --- | --- |
| Pairing done | "We're in this together" | Both avatars slide together, soft haptic, "You're paired with {name}." |
| Signing the pact | Commitment, a little ceremony | Press-and-hold to sign (0.6 s), signature line draws, card "seals" |
| Check-in | Instant, satisfying | Button fills, tick pops, light haptic, count ticks up |
| Partner reacts / cheers | Warmth | Emoji floats up on my habit card; toast at top |
| Rescue | Care, not charity | Sheet framed as "Do something kind for {partner}" |
| **Settle-up reveal (peak)** | Suspense, then joy or gentle humour | Cards flip one by one; stamp thumps onto the card; success haptic |
| **Dream earned (peak)** | Big win | Full-screen confetti in brand colours, Dream title large, recap |
| **End of every session** | Closure | After check-in, Home shows "Nice. {n} to go this week." |

---

## 2. Foundations (design tokens)

All tokens go in `apps/mobile/src/ui/theme.ts`, exported as `light` and `dark` objects with identical keys, plus `useTheme()` reading `useColorScheme()`.

### 2.1 Colour

60/30/10: warm neutral background (60), ink text and surfaces (30), Ember accent (10). Every pair listed below was checked for contrast.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | `#FBF7F3` (warm paper) | `#17141A` | Screen background |
| `surface` | `#FFFFFF` | `#221E26` | Cards, sheets |
| `surfaceMuted` | `#F3EDE7` | `#2C2731` | Grouped rows, inactive chips, empty slots |
| `ink` | `#1C1820` | `#F4EFEA` | Primary text (100%) |
| `inkSecondary` | `ink` at 72% | `ink` at 72% | Body / secondary text |
| `inkTertiary` | `ink` at 52% | `ink` at 56% | Captions, placeholders (only ≥ 13pt Semibold or decorative) |
| `separator` | `ink` at 10% | `ink` at 14% | Hairlines |
| `accent` (Ember, **me**) | `#C8441B` | `#FF8A5C` | Primary buttons, my habits, selection |
| `onAccent` | `#FFFFFF` (4.9:1) | `#1C1820` (7.5:1) | Text on accent |
| `accentSoft` | accent at 8% | accent at 16% | Secondary buttons, my card tint |
| `partner` (Lagoon) | `#1F7A70` | `#4FC3B4` | Partner's habits, avatar ring |
| `partnerSoft` | partner at 8% | partner at 16% | Partner card tint |
| `paceDone` | `#1E7F4F` | `#5BD69A` | Pace: Done |
| `paceOnTrack` | `inkSecondary` | `inkSecondary` | Pace: On track (neutral on purpose) |
| `paceTight` | `#A15C00` | `#F5B54A` | Pace: Tight |
| `paceOut` | `#6B5B7A` | `#B9A8C9` | Pace: Out of reach (muted plum, never red) |
| `stamp` | `#8A6100` text / `#F2C14E` fill | `#F2C14E` | Stamps, Dream |
| `destructive` | `#C0262D` | `#FF6B6B` | Delete / leave / veto only |
| `scrim` | `#000000` at 45% | `#000000` at 55% | Over photos |

Shadows: tinted, never pure black. `shadowCard = { color: ink, opacity: 0.06 (light) / 0 (dark), radius: 16, y: 4 }`. In dark mode, depth comes from `surface` being lighter than `bg`, not from shadows.

### 2.2 Typography

System font, tabular digits for every number (`fontVariant: ['tabular-nums']`). Scales with Dynamic Type (`allowFontScaling` on, `maxFontSizeMultiplier` 2.0 for `display`).

| Token | Size / line | Weight | HIG equivalent | Use |
| --- | --- | --- | --- | --- |
| `display` | 34 / 41 | Semibold | Large Title | Screen titles, big counts on reveal, Dream title |
| `title` | 22 / 28 | Semibold | Title 2 | Section and card titles, sheet titles |
| `body` | 17 / 22 | Regular / Semibold | Body / Headline | Everything else; buttons use Semibold |
| `caption` | 13 / 18 | Regular / Semibold | Footnote | Meta text, pace pill, timestamps, tab labels |

That's 4 sizes and 2 weights, nothing else. Emphasis comes from weight and ink opacity, not new sizes. Values beat labels: in "2 / 3 this week", "2 / 3" is `body` Semibold `ink`, "this week" is `caption` `inkSecondary`.

### 2.3 Spacing, layout, radius

- Spacing scale `space`: `4, 8, 12, 16, 24, 32, 48, 64`.
- Screen side margin **16** (20 on ≥ 414pt wide). Card padding **16** (compact rows) or **24** (hero cards).
- Gap inside a group **8–12**; between groups **24**; between sections **32**. (Related = close, unrelated = 2× apart.)
- Radius `radius`: `sm 8` (chips, thumbnails), `md 16` (cards, buttons), `lg 24` (sheets, hero cards), `full` (avatars, pills, check-in button).
- Primary actions in the **bottom third** (thumb zone): sticky bottom buttons on flows, check-in buttons on the right edge of each habit card.

### 2.4 Iconography

SF Symbols via `expo-symbols` on iOS; same-meaning Material Symbols (Rounded) on Android. One mapping file `src/ui/icons.ts`, so screens use names like `Icon name="checkIn"`.

| Name | SF Symbol | Use |
| --- | --- | --- |
| `home` | `house` | Tab: This Week |
| `dream` | `star.circle` | Tab: Dream |
| `jar` | `gift` | Tab: Jar |
| `us` | `person.2` | Tab: Us |
| `checkIn` | `checkmark` | Check-in button |
| `photo` | `camera` | Add proof |
| `rescue` | `lifepreserver` | Rescue |
| `grace` | `leaf` | Grace Pass |
| `cheer` | `hands.clap` | Cheer |
| `ritual` | `figure.2` | Together Ritual |
| `stamp` | `seal.fill` | Stamp |
| `settle` | `envelope.open` | Settle-up |

Icons are 17pt (inline) or 22pt (tab bar, buttons), weight Medium, always paired with a text label except the check-in tick and emoji reactions (which have accessibility labels).

### 2.5 People

- Avatars: the user's photo if set, else **initial on a colour** (me = `accent`, partner = `partner`). Sizes 28 (inline), 40 (cards), 64 (pairing, reveal).
- Me is always shown first (left / top); partner second.
- Use first names in copy ("Sam's habits"), never "your partner" once a name exists.

### 2.6 Motion and haptics

`react-native-reanimated`, spring defaults `{ damping: 18, stiffness: 220 }`. All durations ≤ 350 ms except the two peaks.

| Event | Motion | Haptic (`expo-haptics`) | Reduce Motion version |
| --- | --- | --- | --- |
| Check-in success | Button fills from centre, tick scales 0.6→1.0, count rolls up | `impactLight` | Instant fill, no scale |
| Undo | Fill drains | `selection` | Instant |
| Reaction received | Emoji rises 24pt and fades over 900 ms | none | Emoji badge appears |
| Sign pact (hold) | Ring fills over 600 ms, signature line draws | `impactMedium` on complete | Plain tap to sign + confirm alert |
| Settle reveal | Each outcome card flips (rotateY 180°, 400 ms, 300 ms stagger); stamp drops and squashes | `notificationSuccess` on stamp, `impactLight` per card | Cards fade in in order |
| Dream earned | Confetti (Ember, Lagoon, Stamp gold), 2.5 s | `notificationSuccess` | Static celebration illustration |
| Error | Button shakes 3× 4pt | `notificationWarning` | No shake |

---

## 3. Voice and copy

- Short, warm, second person. Sentence case everywhere. No exclamation marks except in the two peaks.
- Talk about the **week**, not the person: "This week settles Sunday at 6 PM", not "You have 2 days to finish".
- Partner copy is always positive: "Sam checked in for Gym", "Sam could use a hand with Reading" (never "Sam is behind").
- Pace labels: **Done**, **On track**, **Every day counts** (= Tight), **Out of reach this week** (= Out of reach). Shown as text plus icon, never colour alone.
- Outcome labels on the reveal: **Delivered**, **Rescued by {name}**, **Owes {forfeit}**.
- Empty states always say what to do next and have one button.
- Errors say what happened and what to do: "Couldn't save. Tap to retry." / "That code has expired. Ask {name} for a new one."

---

## 4. Component library (`apps/mobile/src/ui/`)

Each component reads tokens from `useTheme()`, accepts an optional `testID`, and exposes an `accessibilityLabel`. Every component has these states where relevant: default, pressed, disabled, loading, error.

| Component | Props (TypeScript) | Visual spec |
| --- | --- | --- |
| `Screen` | `{ title?: string; largeTitle?: boolean; scroll?: boolean; footer?: ReactNode; children }` | `bg`, safe areas, iOS large title that collapses on scroll; `footer` is a sticky bottom area with blur material |
| `Text` | `{ variant: 'display'\|'title'\|'body'\|'caption'; weight?: 'regular'\|'semibold'; tone?: 'primary'\|'secondary'\|'tertiary'\|'accent'\|'partner'\|'destructive' }` | Only way to render text |
| `Button` | `{ label: string; kind: 'primary'\|'secondary'\|'plain'\|'destructive'; onPress; loading?; disabled?; icon?: IconName }` | Height 50, radius `md`, full width in footers; primary = `accent`/`onAccent` with 1px white inner highlight at 12%; secondary = `accentSoft` + `accent` text; loading shows spinner and keeps width |
| `Card` | `{ tint?: 'none'\|'me'\|'partner'\|'stamp'; padding?: 16\|24; children }` | `surface`, radius `md` (`lg` when padding 24), `shadowCard`; tint adds a 1px border at 8% of the tint colour |
| `Avatar` | `{ person: { name: string; photoUrl?: string }; who: 'me'\|'partner'; size: 28\|40\|64 }` | Circle; ring in the person's colour at size 64 |
| `PacePill` | `{ pace: 'done'\|'onTrack'\|'tight'\|'out' }` | Caption Semibold, icon + label, pace colour on 12% tint, radius `full`, height 24 |
| `ProgressDots` | `{ count: number; target: number; who: 'me'\|'partner' }` | One 10pt dot per target (filled = done) — max 7 so it always fits |
| `CheckInButton` | `{ state: 'todo'\|'saving'\|'done'\|'error'; onPress; onLongPress }` | 56×56 circle at the card's right edge. todo = 2px `accent` ring; saving = ring spinner; done = filled `accent` with tick; error = `paceTight` ring + retry icon. Long-press opens context menu (Add photo, Check in for an earlier day, Undo, Ask for Grace Pass) |
| `HabitCard` | `{ habit: { title: string; target: number; count: number; pace }; owner: 'me'\|'partner'; todayState?; latestCheckIn?; onCheckIn?; onReact?; graced?: boolean }` | Row: title (body Semibold, 2 lines max) + `ProgressDots` + "2 / 3 this week" + `PacePill`; right side = `CheckInButton` (me) or reaction button (partner). Graced habit shows `grace` icon and "Excused this week" |
| `RitualCard` | `{ title; target; sharedDays; meToday: boolean; partnerToday: boolean; onCheckIn }` | Both avatars side by side, each with a tick state; count of shared days; check-in button for me |
| `StakeCard` | `{ mine: string; theirs: string; partnerName }` | Two rows "If I fall short: {forfeit}" / "If {name} falls short: {forfeit}"; `gift` icon |
| `ActivityRow` | `{ event: ActivityEvent }` | Avatar 28 + one sentence + relative time (caption); photo thumb 40×40 radius `sm` if present |
| `ReactionBar` | `{ selected?: Emoji; onSelect }` | 5 emoji (🔥 👏 💪 ❤️ 😂) in a capsule popover, 44pt each |
| `CheerSheet` | `{ cheers: string[12]; sentToday: boolean; onSend }` | Grid of 12 preset chips; after sending: "Cheer sent. One a day keeps it special." |
| `Sheet` | `{ title; detents?: ('medium'\|'large')[]; children; footer? }` | iOS form sheet (Expo Router `presentation: 'formSheet'`), grabber, radius `lg` |
| `Chip` | `{ label; selected; onPress; icon? }` | Height 36, radius `full`, `surfaceMuted` / selected `accentSoft` + `accent` border |
| `Stepper` | `{ value: number; min: number; max: number; onChange }` | – value + ; for weekly target (1..7, capped by days left) |
| `StampSlot` | `{ state: 'empty'\|'stamped'\|'noStamp'\|'future'\|'current' }` | 56pt circle; stamped = `stamp` fill + `seal.fill`; noStamp = dashed outline; current = accent ring |
| `EmptyState` | `{ icon; title; body; action?: { label; onPress } }` | Centred, illustration-sized icon 48, title + body + one `Button` |
| `Toast` | `{ message; icon?; tone?: 'neutral'\|'error' }` | Top banner under the status bar, 3 s, swipe up to dismiss |
| `CountdownLabel` | `{ to: Date; prefix: string }` | "Settles Sun 6:00 PM · 2 days" ; updates every minute |

---

## 5. Navigation and flow

### 5.1 Structure

```
(auth)  sign-in → verify-code
(pair)  name+schedule → create-or-join → invite (share) | join (enter code) → dream/new → forfeit menu (first approval)
(tabs)  This Week | Dream | Jar | Us        ← native tab bar, blurred material, icons + labels
modals  pact/setup        (full-screen modal, own nav stack: habits → ritual → forfeit → review & sign)
        checkin/photo     (sheet, large)
        rescue            (sheet, medium→large)
        grace/request     (sheet, medium)  grace/answer (sheet, medium; opened from notification)
        cheer             (sheet, medium)
        settle/[pactId]   (full-screen modal, the reveal)
        season/recap      (full-screen modal)
        week/[pactId]     (push inside Us: a past week)
```

### 5.2 Routing rules

- App opens on **This Week**. Deep links: notification → the matching screen (settle-up → `settle/[id]`; grace request → `grace/answer`; partner activity → This Week scrolled to Activity).
- A user without a couple always lands in `(pair)`. A couple without an active season lands on `dream/new` after pairing.
- Back on modals = swipe down (sheets) or "Cancel" top-left (full-screen). Unsaved pact edits ask "Discard changes?".

### 5.3 Core journeys (tap count budget)

| Journey | Budget | Path |
| --- | --- | --- |
| Check in | **1 tap** | Home → CheckInButton |
| Check in with photo | 3 taps | Long-press → Add photo → shutter/confirm |
| React to partner | 2 taps | Partner card reaction button → emoji |
| Set pact using last week | 3 taps | "Set this week's pact" → "Same as last week" → hold to sign |
| Settle up | 2 taps + reveal | Home banner → watch reveal → "Confirm" |

---

## 6. Screen specs

Each spec lists content top to bottom. "Footer" = sticky bottom area in the thumb zone.

### 6.1 Sign in and pairing (F1, F2)

**Sign in.** Large title "Pact", tagline "Bet on each other." (`title`, `inkSecondary`), illustration of two stamps overlapping. Email field, footer `Button primary` "Send code". Verify screen: 6 single-digit boxes (`display`, tabular), auto-advance, iOS one-time-code autofill, "Resend in 0:30".

**About you.** "What should Sam call you?" name field; "When do you settle up each week?" Weekday chips (Mon–Sun, Sun selected) + time wheel (15-min steps, default 6:00 PM); caption "Timezone: Europe/London · Change". Footer "Continue". (Wheel is fine here: one-time setup.)

**Create or join.** Two large cards: "Start a pact" (I'll invite my partner) / "I have a code". 

**Invite.** Big code in `display` with letter spacing, "Expires in 7 days". Primary "Share invite" (native share sheet with link). Below: avatar of me + dashed empty avatar, "Waiting for your partner…" with a slow pulse. When partner joins: avatars slide together → "You're paired with {name}." → continue.

**Join.** Code field (uppercase, auto-format). Errors inline under the field (section 9).

### 6.2 Dream and season setup (F4)

"What are you playing for?" text field ("Weekend in Lisbon") + 6 suggestion chips with emoji (🍝 Fancy dinner, ✈️ Weekend away, 🎟️ Concert, 🧖 Spa day, 🛋️ New sofa, ✨ Something else). "Stamps needed" segmented control 4 5 **6** 7 8 with caption "6 of the next 8 weeks where you both deliver." Live preview: a stamp card with 8 slots, the needed ones outlined. Footer "Start season".

### 6.3 Forfeit menu (F3) — inside Jar, also shown once during pairing

Header copy: "Favours you're both happy to owe. Pick a few." Grouped list:
- **Approved by both** (usable): row with title, ✓ both avatars.
- **Waiting for {name}**: approved by me only.
- **Suggestions**: the 30 presets, each row with "Approve" (secondary small button).
- Bottom: "Add your own" row → sheet with 60-char field; money words show an inline message "Keep it a favour, not money."
Swipe left on any approved row → "Veto" (destructive) with confirm: "Remove {forfeit} for both of you?". Empty "Approved by both" state: "Approve at least one favour together to set a pact."

### 6.4 This Week (Home) — the core screen (F5–F12, F15–F17)

Layout shared by all states:

```
┌──────────────────────────────────────┐
│ This Week                    (large) │
│ Dec 9 – 15 · Settles Sun 6 PM · 2d   │ caption, CountdownLabel
│ ⭐ Week 3 of 8 · 2/6 stamps · Lisbon │ tappable → Dream tab
├──────────────────────────────────────┤
│  [state-specific content]            │
└──────────────────────────────────────┘
```

**State A — no pact.** `EmptyState`: icon `settle`, "New week, new pact", body "Pick 1–3 habits and a favour. It takes 3 minutes.", action "Set this week's pact". If partner started: Card tint partner with avatar "Sam has added their habits. Your turn." Below: "Last week" one-line result row → opens reveal (read-only).

**State B — draft, not signed by both.** Pact card (radius `lg`, padding 24): "Your pact" list of my habits (title, "3× this week"), my forfeit; divider; "{name}'s pact" (read-only, partner colour). Two signature lines at the bottom of the card: mine and theirs ("Signed ✓" or "Not yet"). Footer: primary "Review and sign" → opens pact setup at the review step; after I sign: secondary disabled "Waiting for {name} to sign" + "Edit" plain button (editing removes both signatures — confirm alert says so).

**State C — active (core).**
1. Section "Your habits": `HabitCard` per habit (tint me). Today's check-in state in the button. If all done today: inline caption "Nice. 2 to go this week."
2. `RitualCard` (if set), section title "Together".
3. Section "{name}'s habits": `HabitCard owner="partner"`. Each card's right side = reaction button on their latest check-in (shows the emoji I sent). Below the section: a row of two buttons — "Send a cheer" (`cheer`, disabled after use: "Cheered today") and, only when one of their habits is tight / out of reach, "Rescue {name}" (`rescue`, secondary, partner colour) with caption "{name} could use a hand with Reading."
4. `StakeCard` "What's at stake".
5. "Activity" — last 5 `ActivityRow`s, "See all" → this week's detail.
Grace Pass: from the habit's context menu → "Ask {name} to excuse this habit". Pending: pill "Grace requested" on the card.

**State D — settle-up open.** A hero card replaces the header area: stamp-gold tint, `envelope.open`, "Settle-up is open", "{name} has settled" or "Waiting for {name}", caption "Finalises automatically in 17 h". Footer primary "Settle up". Habit cards stay below (check-ins still allowed) with a caption "There's still time to check in."

**State E — week final, no next pact.** Result card: stamp earned ("Stamp earned ⭐") or not ("No stamp this week"), who owes what with a link to Jar. Footer primary "Set next week's pact".

**Loading:** skeleton cards (surfaceMuted blocks with a slow shimmer; static under Reduce Motion). **Offline:** a top caption strip "You're offline. Check-ins will need a connection." and check-in buttons disabled with that hint.

### 6.5 Pact setup (F5, F15, F19, F20) — full-screen modal, 4 steps

Progress: 4 small segments at the top. Footer always holds the step's primary button.

1. **Your habits.** If a previous pact exists, top card "Same as last week" (lists last week's habits + forfeit; one tap fills everything and jumps to step 4). Then my habit rows (title + `Stepper` target, swipe to delete), "Add a habit" → sheet with template groups as horizontal tabs (Move, Mind, Sleep, Screen, Home, Together), each template a `Chip` with emoji and suggested target, plus "Write your own" (40-char counter). Limit 3: the add row becomes caption "3 habits max. Keep it doable." Mid-week caption: "4 days left, so targets go up to 4."
2. **Together Ritual (optional).** "Do one thing together this week?" Template chips from the Together group + "Skip". Shows whether the partner already proposed one.
3. **Your favour.** "If you fall short, you'll owe {name}…" single-select list of approved forfeits (radio rows). Empty → link to forfeit menu.
4. **Review and sign.** Pact card (as in State B) with both sides. Footer: "Hold to sign" button with fill ring (section 2.6). Caption: "Changing anything later removes both signatures."

### 6.6 Check-in with photo (F6)

Sheet (large): camera / library choice (native picker), preview with radius `md`, optional caption field (not in v1 → leave out), primary "Check in with photo". Upload progress inside the button. Earlier day: date chips for the past days of this week only (future days not shown).

### 6.7 Rescue (F8)

Sheet: title "Do something kind for {name}", body "Your act of care cancels {name}'s favour this week. They'll owe you a rescue back." Text area 140 chars with counter, "Add photo" plain button, ideas chips ("Made their lunch", "Took the kids out", "Booked the class"). Footer primary "Send rescue" (partner colour). Caption if I haven't delivered yet: "Counts if you deliver your own week too."

### 6.8 Grace Pass (F16)

**Request sheet:** "Ask {name} to excuse {habit} this week?", reason field (80 chars), caption "You have 1 grace pass this season." Footer "Ask {name}".
**Answer sheet (partner):** request card with the requester's avatar, habit and reason; two buttons side by side: secondary "Not this time", primary "Grant grace". After granting, requester sees a toast "{name} granted your grace pass 🌿".

### 6.9 Settle-up reveal (F9, F18) — the peak

Full-screen, `bg` with a soft radial glow in `stamp` at 10% behind the centre.

1. Title "Week of Dec 9" (`title`), subtitle "Let's see how it went."
2. **My card** flips → avatar 64, outcome label (`display`): Delivered / Rescued by Sam / Owes "Cook dinner". Habit summaries in caption ("Gym 3/3 · Reading 4/5").
3. **Partner card** flips the same way (partner tint).
4. **Stamp**: if earned, the stamp drops onto a mini stamp card ("3 / 6"); if not, the empty slot shows a dashed outline and "No stamp this week. Next week's a fresh one."
5. **Reflection**: "What was the best moment of our week?" text field; after I answer: "Your answer is in. Sam's appears when they answer." When both have answered: both answers side by side.
6. Footer primary "Confirm week". After confirm: "Waiting for {name}" + "Done" to close.

Rescued/owes outcomes use humour, not shame: "Owes 'Foot rub' — a pact is a pact."

### 6.10 Dream tab (F4, F22)

Large title "Dream". Hero card (padding 24): Dream title in `display`, "2 of 6 stamps", stamp card of 8 `StampSlot`s in a 4×2 grid, week labels under each slot. Status line: "Still within reach — 4 good weeks left" or "This season's Dream is out of reach. Keep playing for the recap." Section "Past seasons": rows with Dream title, badge "Earned ⭐" or "Season over", "8 weeks · 5 stamps" → recap.

### 6.11 Season recap (F22) — second peak

Full-screen paged story (swipe horizontally, dots indicator), 5 pages: (1) "You earned Lisbon!" with confetti, or "Season over" kindly framed; (2) stamps grid; (3) check-ins each (two big numbers in `display`, me vs partner colours); (4) best week + rescues given each; (5) favours served each. Last page footer: primary "Start a new season" → Dream setup.

### 6.12 Jar (F12, F3)

Segmented control at top: **You owe** | **Owed to you** | **Menu**.
- Rows: forfeit title (body Semibold), "Week of Dec 9", status pill (Owed / Served ✓). In "Owed to you": trailing button "Mark served" → sheet with optional photo → toast "Marked as served. Sweet."
- Rescue debts shown at the top of each list as a special row ("You owe Sam a rescue").
- Empty states: "Nothing owed. Look at you two." / "No favours owed to you yet."
- Menu = section 6.3.

### 6.13 Us (F13, F14)

Grouped iOS list (inset grouped style).
- Couple header: both avatars 64, "Alex & Sam", "Playing since Oct 2026".
- **History**: rows per past week ("Dec 2 – 8 · ⭐ Stamp"), → week detail: both outcomes, each habit with its check-in days as dots across Mon–Sun, photo grid (3 columns, radius `sm`), tap = full-screen photo viewer.
- **Schedule**: "Settle up" → Sun 6:00 PM (caption "Changes start from your next pact."); timezone.
- **Notifications**: reminder time (default 7:00 PM); switches for each partner-activity type (section 7).
- **Account**: name, email, "Leave couple" (destructive), "Delete account" (destructive, two-step confirm with typed "DELETE").

---

## 7. Notifications (presentation)

Server sends; the app only designs the text, grouping and landing screen. Thread IDs group them per week on iOS. Titles are the app name; bodies follow section 3 copy rules.

| Type | Body example | Lands on |
| --- | --- | --- |
| Pact time | "New week, new pact. It takes 3 minutes." | Pact setup |
| Pace (own habit tight) | "Gym needs you today: 2 to go before Sunday." | Home, habit highlighted |
| Settle-up open | "Settle-up is open. See how your week went." | Reveal |
| Last call | "This week settles in 2 hours." | Reveal |
| Grace request | "Sam asked for a grace pass on Gym." | Grace answer sheet |
| Partner activity | "Sam checked in for Reading 📸", "Sam rescued you 🛟", "Your answers are in" | Home / reveal |

In-app, while the app is open, the same events show as a `Toast` instead of a system banner. Permission prompt: asked after the first pact is signed, with a pre-prompt card: "Let Pact be the referee. We'll remind you about your own habits — never about Sam's."

---

## 8. Accessibility

- VoiceOver labels on every control: CheckInButton = "Check in, Gym, 2 of 3 this week, on track"; state changes announced ("Checked in").
- Pace and outcome never rely on colour alone (icon + word).
- Dynamic Type: at accessibility sizes, HabitCard switches to vertical layout (title, then dots + count, then full-width check-in button).
- Hit areas ≥ 44pt even for 28pt avatars and emoji (use `hitSlop`).
- Reduce Motion and Reduce Transparency (solid `surface` instead of blur) respected.
- Photo proofs: alt text "Photo for {habit} on {day}".

---

## 9. States for edge cases (product_plan §8)

| Case | UI |
| --- | --- |
| Different timezones / DST | All times shown in the couple's timezone with a caption "(Europe/London time)" if the device timezone differs |
| Start mid-week | Stepper max = days left; caption explains why |
| Double tap | Button is `saving` after the first tap and ignores further taps |
| Partner never settles | Hero card counts down to auto-finalise; afterwards reveal shows "Finalised automatically" |
| Schedule changed mid-week | Header keeps the current week's time; Us shows "From next pact: Sat 10:00 AM" |
| Ritual undone by one partner | Ritual day shows only one tick; shared count drops; no blame copy |
| Grace after settle-up opens | Menu item hidden; caption in context menu "Grace passes close when settle-up opens" |
| Partner leaves / deletes | Full-screen card: "{name} has left the pact. Your history is safe." Primary "Invite someone" |
| Invite errors | Inline under the code field: expired → "That code has expired. Ask for a new one."; used → "That code has already been used."; own → "That's your own code — send it to your partner."; full → "That couple is already full." |
| No internet at check-in | Button returns to `error` state, toast "Couldn't save. Tap to retry." |

---

## 10. File structure

```
apps/mobile/src/ui/
  theme.ts            tokens (colour light/dark, type, space, radius, shadow, motion) + useTheme()
  icons.ts            IconName → SF Symbol / Material Symbol map; <Icon />
  Text.tsx  Button.tsx  Card.tsx  Screen.tsx  Sheet.tsx  Avatar.tsx  Chip.tsx  Stepper.tsx
  PacePill.tsx  ProgressDots.tsx  CheckInButton.tsx  HabitCard.tsx  RitualCard.tsx
  StakeCard.tsx  ActivityRow.tsx  ReactionBar.tsx  StampSlot.tsx  EmptyState.tsx
  Toast.tsx  CountdownLabel.tsx  Confetti.tsx
  haptics.ts          wraps expo-haptics; no-ops when the user turned haptics off
  index.ts            re-exports
apps/mobile/src/copy.ts       every user-facing string (section 3 rules)
apps/mobile/app/              screens per section 5.1
apps/mobile/__tests__/ui/     component tests
```

---

## 11. Design → build workflow

1. Build tokens and components first (Task D0–D1), with a hidden **Gallery** route (`app/dev/gallery.tsx`, dev builds only) that shows every component in every state, light and dark. Review it on a real device before building screens.
2. Build screens milestone by milestone (product_plan §9), each from components only.
3. After each milestone: screenshot each new screen in light, dark and AX3 type on a 375pt simulator and compare with this spec.

---

## 12. Build tasks

Each task ends with a working, testable result. Tests use jest-expo + React Native Testing Library; run with `npm test -w apps/mobile`.

### Task D0: Theme tokens, icons, copy rules

**Files:** Create `src/ui/theme.ts`, `src/ui/icons.ts`, `src/ui/haptics.ts`; Modify `src/copy.ts`; Test `__tests__/ui/theme.test.ts`, `__tests__/ui/copy.test.ts`

**Interfaces — Produces:** `type Theme = typeof light`; `light`, `dark`; `useTheme(): Theme`; `space`, `radius`, `type` objects as in section 2; `<Icon name: IconName size?: 17|22 color?: string />`; `haptic.success() / light() / medium() / selection() / warning()`.

- [ ] **Step 1: Failing tests.** `light and dark have identical keys`; `every text/background pair in CONTRAST_PAIRS is ≥ 4.5` (pairs: ink/bg, ink/surface, onAccent/accent, partner/bg, paceDone/surface, paceTight/surface, paceOut/surface, stamp text/surface, destructive/surface, in both modes); `type has exactly 4 sizes [34,22,17,13]`; `every space value is divisible by 4`; `copy contains no banned word` (regex `/\b(behind|missed|late|failed|lazy|still haven't|wager|cash)\b|gambl|\$/i` over every string in `copy.ts`, allowing "Bet on each other").
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with the exact values from section 2. **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `"ui: design tokens, icons, haptics and copy rules"`

### Task D1: Core components + Gallery

**Files:** Create every component in section 10 except `Confetti`, and `app/dev/gallery.tsx`; Test `__tests__/ui/components.test.tsx`

**Interfaces — Consumes:** D0. **Produces:** the props in section 4, exactly.

- [ ] **Step 1: Failing tests.** `Button loading keeps label width and is not pressable`; `CheckInButton announces "Check in, Gym, 2 of 3 this week, on track"`; `CheckInButton in saving state ignores a second press`; `PacePill tight renders text "Every day counts"` (never colour only); `HabitCard wraps a 40-char title to two lines`; `HabitCard renders at AX3 without truncating "2 / 3"` (render with font scale 3.0, assert count text has no `numberOfLines` truncation and button is full width); `ProgressDots renders target dots, count filled`; `StampSlot noStamp has dashed border`.
- [ ] **Step 2:** FAIL. **Step 3:** Implement per section 4. **Step 4:** PASS.
- [ ] **Step 5: Manual check.** Open Gallery on iOS simulator (375pt) in light, dark, AX3, Reduce Motion. Every component matches section 4.
- [ ] **Step 6: Commit** `"ui: core component library and dev gallery"`

### Task D2: M1 screens — sign in, pairing, Dream setup, forfeit menu, Us/settings (F1–F4, F14)

**Files:** `app/(auth)/*`, `app/(pair)/*`, `app/dream/new.tsx`, `app/(tabs)/jar.tsx` (Menu segment only), `app/(tabs)/us.tsx`; Test `__tests__/screens/pairing.test.tsx`, `forfeitMenu.test.tsx`, `us.test.tsx`

- [ ] **Step 1: Failing tests.** each invite error code shows its exact message from section 9; `Dream setup preview shows 8 slots with {needed} outlined`; `custom forfeit with "money" shows "Keep it a favour, not money." and Save is disabled`; `veto asks "Remove {forfeit} for both of you?"`; `Delete account needs typed DELETE before the button enables`; `schedule row shows "Changes start from your next pact."`.
- [ ] **Step 2–4:** FAIL → implement per 6.1–6.3, 6.13 → PASS.
- [ ] **Step 5: Commit** `"mobile: pairing, dream setup, forfeit menu and settings UI"`

### Task D3: M2 screens — This Week states A–C/E, pact setup, check-in, reactions, history (F5–F7, F10, F13)

**Files:** `app/(tabs)/index.tsx` (This Week), `app/pact/setup/*`, `app/checkin/photo.tsx`, `app/week/[pactId].tsx`; Test `__tests__/screens/home.test.tsx`, `pactSetup.test.tsx`

- [ ] **Step 1: Failing tests.** `Home renders state A/B/C/E from the pact fixture` (one test each, asserting the primary action label); `check-in shows saving, then done only after server success`; `failed check-in shows error state and toast "Couldn't save. Tap to retry."`; `Home moves from State C to D when the clock passes settle_opens_at` (inject clock); `partner section never contains banned words` (render with a partner at "out" pace, scan all text); `Same as last week fills habits and forfeit and jumps to review`; `mid-week stepper max equals days left`; `fourth habit cannot be added: shows "3 habits max. Keep it doable."`; `editing after signing shows the "removes both signatures" confirm`; `photo thumbnail caption has scrim token in dark mode`.
- [ ] **Step 2–4:** FAIL → implement per 6.4 (A, B, C, E), 6.5, 6.6, 6.13 history → PASS.
- [ ] **Step 5: Commit** `"mobile: this week, pact setup, check-ins and history UI"`

### Task D4: M3 screens — rescue, settle-up reveal, Jar, Dream tab (F8, F9, F12)

**Files:** `app/rescue.tsx`, `app/settle/[pactId].tsx`, `app/(tabs)/jar.tsx`, `app/(tabs)/dream.tsx`, `src/ui/Confetti.tsx`; Test `__tests__/screens/settle.test.tsx`, `jar.test.tsx`, `dreamTab.test.tsx`

- [ ] **Step 1: Failing tests.** `Rescue {name} button only when a partner habit is tight or out`; `rescue note over 140 chars disables Send`; `reveal shows my card then partner card then stamp, in that order` (Reduce Motion on: assert order of elements); `outcome labels are exactly Delivered / Rescued by {name} / Owes {forfeit}`; `no stamp shows "No stamp this week. Next week's a fresh one."`; `after confirm shows "Waiting for {name}"`; `Jar "Mark served" only in Owed to you`; `Dream tab shows "{stamps} of {needed} stamps" and 8 slots`.
- [ ] **Step 2–4:** FAIL → implement per 6.7, 6.9 (without reflection), 6.10, 6.12, State D of 6.4 → PASS.
- [ ] **Step 5: Manual check** of the reveal on device with sound off: timing per section 2.6, haptic on stamp.
- [ ] **Step 6: Commit** `"mobile: rescue, settle-up reveal, jar and dream UI"`

### Task D5: M4 — notification copy, permission pre-prompt, in-app toasts (F11, F21)

**Files:** `src/notifications/copy.ts`, `src/notifications/routes.ts`, `app/notifications-intro.tsx`; Test `__tests__/notifications.test.ts`

- [ ] **Step 1: Failing tests.** `every notification body passes the banned-word check`; `routes maps each type to the screen in section 7`; `pre-prompt appears once, after the first signed pact`; `foreground event shows Toast, not a system banner`.
- [ ] **Step 2–4:** FAIL → implement per section 7 → PASS.
- [ ] **Step 5: Commit** `"mobile: notification copy, routing and permission pre-prompt"`

### Task D6: M5 — templates, same as last week, Grace Pass (F16, F19, F20)

**Files:** `src/templates.ts` (24 templates, 6 groups, emoji + suggested target), `app/grace/request.tsx`, `app/grace/answer.tsx`; Modify pact setup step 1; Test `__tests__/screens/grace.test.tsx`, `templates.test.ts`

- [ ] **Step 1: Failing tests.** `templates: 6 groups × 4, titles ≤ 40 chars, targets 1..7`; `grace request shows passes left this season`; `grace not offered for the ritual or after settle-up opens`; `granted habit card shows "Excused this week"`.
- [ ] **Step 2–4:** FAIL → implement per 6.5 step 1 and 6.8 → PASS.
- [ ] **Step 5: Commit** `"mobile: habit templates and grace pass UI"`

### Task D7: M6 — ritual, cheers, reflection, season recap (F15, F17, F18, F22)

**Files:** pact setup step 2, `RitualCard` wiring in Home, `app/cheer.tsx`, reflection block in `settle/[pactId].tsx`, `app/season/recap.tsx`; Test `__tests__/screens/together.test.tsx`, `recap.test.tsx`

- [ ] **Step 1: Failing tests.** `ritual shared count only counts days with both ticks`; `cheer sheet shows 12 presets and is disabled after one send today`; `reflection hides partner answer until both answered`; `recap has 5 pages and the last has "Start a new season"`; `missed season recap uses "Season over" copy, not failure words`.
- [ ] **Step 2–4:** FAIL → implement per 6.4 (ritual), 6.9 step 5, 6.11 → PASS.
- [ ] **Step 5: Manual check** of the recap and confetti on device, light and dark.
- [ ] **Step 6: Commit** `"mobile: ritual, cheers, reflection and season recap UI"`

---

## 13. Later (P2, design notes only)

- **Share card (F23):** 1080×1920 image, `bg` paper texture, stamp card + Dream title, both first names, small "Pact" wordmark.
- **Widget (F24):** small = my habits' dots + check-in deep link; medium = me and partner side by side, neutral partner colours.
- **Dream photo (F25):** photo becomes the Dream hero background under a `scrim`.

## 14. Open design questions

1. Hold-to-sign vs simple tap + confirm: test with 5 couples; keep hold only if they like it.
2. Should the reveal play automatically for the second partner if the first already settled, or always wait for a tap?
3. Brand wordmark and app icon (a seal / stamp shape in Ember on paper is the working direction).
4. Is the Ember + Lagoon pairing distinct enough for colour-blind users? (Positions and avatars also separate me/partner, so colour is never the only cue.)
