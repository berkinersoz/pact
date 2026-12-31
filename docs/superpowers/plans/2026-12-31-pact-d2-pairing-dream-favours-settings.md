# Pact D2: Pairing, Dream, Favours and Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two people can sign in, pair, agree on a Dream with their own picture, say yes to favours and change every setting, all in the new design; the first version's look is gone.

**Architecture:** Routes stay thin and render one folder each from `src/screens/`. Screens read through hooks in `src/queries/`, write through `useApiMutation`, and turn rows into what they show with plain functions that are tested without drawing. Looks come only from `src/ui/theme.ts` and `src/ui/`. The database and the API don't change.

**Tech Stack:** Expo SDK 58, Expo Router (`expo-router/native-tabs`, `formSheet`), React Query, `@expo/ui`, `expo-image-picker`, `expo-image`, jest-expo, Testing Library. No new package.

**Spec:** `design.md` 5.6, 5.7, 5.8 (favour menu), 6, 7, 8, 9 and 11 (D2); `product_plan.md` 3.2 and 8; `PROJECT_STRUCTURE.md`. Boards, read live and never written to: `D-SignIn`, `D-SignInCode`, `D-PairYou`, `D-PairInvite`, `D-PairJoin`, `D-Paired`, `D-DreamNew-1` to `-4` with `-1b`, `D-Dream`, `D-DreamPhoto`, `D-DreamList`, `D-DreamEmpty`, `D-DreamAsk`, `D-DreamAgreed`, `D-DreamSuggest`, `D-DreamSent`, `D-DreamReply`, `D-DreamEdit`, `D-JarEmpty`, the menu inside `D-Jar`, `D-UsEmpty`, `D-SoloDream`, `D-SoloJar`, `D-SoloUs`, `D-SetSchedule`, `D-SetNotify`, `D-SetAccount`, `D-SetLeave`, `D-SetDelete`. Skills: `expo-design-system`, `expo-native-ui`, `expo-router`, `expo-ui`, `expo-data-fetching`.

## Global Constraints

- iOS first; Android uses the same layout. Light and dark follow the phone. Everything runs in Expo Go for SDK 58.
- App text is English only, in `src/copy.ts`, and passes the banned-word test. Use the partner's name, and "they" for them.
- No colour, font size, font family or weight outside `theme.ts` and `src/ui/art/`. Spacing comes from `spacing`; edges use `screenMargin`. A single optical nudge may stay inline with a comment.
- Touch targets at least 44 by 44. Text scales; `minHeight`, never `height`, on anything that holds text. Every screen scrolls, and its main button is reachable at the largest text and with the keyboard open.
- Four states for every screen that loads: loading, couldn't load, empty, content. Empty never shows while loading.
- A form keeps what was typed when saving fails, and closes only after a save succeeded. A button can't be pressed twice while it saves.
- Leaving, deleting and removing a favour ask first. Nothing else interrupts.
- Every enabled control does what it says.
- Files: components PascalCase, others camelCase, tests in `__tests__/screens/`. `queries.ts` splits by subject.
- Work on `claude/vibrant-keller-fhqa5y`. Don't push to `main`.

## Checked before writing this plan

- **The system tab bar works with our own icons.** `NativeTabs` with a PNG in `template` mode renders in jest, type-checks and exports for iOS. The import is `expo-router/native-tabs`; the `unstable-` path is deprecated in 58.1.
- **The system time picker** (`@expo/ui/community/datetime-picker`) renders in jest, but has no 15-minute step, and draws nothing on the web.
- **What the app can already read:** `dreams`, `dream_offers`, `weeks`, `habits`, `habit_weeks`, `checkins`, `week_feelings` and `past_members` are all readable by the couple. Photos are in a private bucket, so showing one needs a signed URL.
- **Nothing calls `sync` yet.** The API expects the app to call it on opening.
- **A solo couple is always sent to the invite screen** by `entryRoute`, so someone alone can't reach the tabs, Settings or account deletion.

## Design system audit (`expo-design-system`)

The declared system is `src/ui/theme.ts` with `src/ui/`. We extend it and add no second one.

| Found | Plan |
| --- | --- |
| `src/ui.tsx` is a competing set of styles: 16 lines of own colours, sizes and spacing, used by nine files | Task 9 deletes it and `SchedulePicker.tsx`; Tasks 2 to 8 move their users |
| `drift.test.ts` covers `src/ui/` and `src/screens/` only | Task 9 adds `app/`, where nothing may style itself any more |
| Nothing checks spacing | Task 1 adds a check: `margin*`, `padding*` and `gap` in `src/screens/` take a token or 0, or carry a comment |
| `Button` has no form for deleting | `kind: 'danger'`: `danger` text on `field` |

New shared components, each used by two or more screens. Everything else stays in its screen's folder.

| Component | Used by |
| --- | --- |
| `Screen` | every full screen: header, scroll, buttons at the bottom |
| `TextField` | sign in, about you, join, Dream name, a line for the partner, own favour, DELETE |
| `Row` | settings, Us, account, favour menu, counting habits |
| `WeekdayPicker`, `TimeField` | about you, settle-up settings, notifications |
| `ChoicePair` | answering a Dream now, a habit in D3 |

Skill rules we don't follow, because the approved boards decide otherwise: system colours and fonts; SF Symbols; a system navigation title (the boards have a small title with round buttons, and the swipe back still works); `Alert` for leaving and deleting (boards draw sheets, and deleting needs a typed word). Its "native slop" list is used as a check in the final look: grouped rows with hairlines instead of cards, no spinner between states, the main button never under the keyboard.

## Decisions the spec leaves open

1. **The system tab bar on every version.** `design.md` 2.5 asks for a hand-made floating bar before iOS 26. The system's own bar gives Liquid Glass on iOS 26 and the usual bar elsewhere, with nothing to maintain. Labels and icons are ours.
2. **Alone goes to the tabs.** After **About you** comes the invite screen, and **Start on my own for now** opens Today. Opening the app later goes straight to Today, which carries **Bring your partner in**. This also lets someone alone reach Settings and delete their account.
3. **Paired is shown once on each phone**, wherever the person is when the partner joins. The phone remembers it (`pact.pairedSeen.<coupleId>`), so a reinstall shows it once more.
4. **Counting habits without any habits.** Making a habit is D3, and a new couple has none. Step 3 of New dream then says "Your habits come next. You can choose which ones count any time." and goes on. With at least one habit, one must be picked, as on the board. **New habit for this dream** arrives with D3.
5. **Alone or with a Dream already on the way, New dream saves instead of sends.** Step 4 reads **Save our Dream**; step 3 is skipped when alone.
6. **A saved Dream** shows on the Dream tab with **Send to Sam** once there is a partner. The first saved one is offered; the others are in **Your dreams**.
7. **Waiting for the partner's yes** is the path with every step ahead, "Waiting for Sam's yes", **Change it**, and **Take it back** for whoever made the Dream.
8. **Ask or reply:** a first version from the partner opens `D-DreamAsk`. If you had already sent one, it opens `D-DreamReply` with yours beside theirs. A new number for a running Dream uses the same reply with one row.
9. **A photo uploads when the Dream is sent or saved**, not when it is picked, so a flow left half way leaves nothing behind. A failed send keeps the uploaded path for the next try.
10. **Library or camera** is a short system menu. If the camera isn't allowed, one line says so and opens the phone's settings.
11. **Settle time snaps to the nearest quarter hour**, because the API only takes those. Times read "18:00", as on the boards. The first-version chips go.
12. **Notification switches are saved now and used in M4.** The screen says nothing untrue: it lists what each switch is for.
13. **The favour menu** follows the panel inside `D-Jar` and has no board of its own. Sections: **Sam said yes** (answer first), **Both said yes**, **Waiting for Sam**, **Ideas**. Taking one off the menu is on the row's own menu button and asks first.
14. **Today stays a placeholder until D3:** title, the invite card when alone, otherwise the Dream card or **Choose our Dream**. The Jar shows its jar without actions if something is in it already.
15. **`Sam has left Pact. Your history is safe.`** shows on Us while you are alone. You were left, and didn't leave, when your member row is older than your couple.

## Review Focus

1. Both partners act at once: the version changed while a Dream was on screen. Expect the new version and "This has changed since you opened it", never a send over it. (Task 6)
2. The partner joins, leaves or deletes their account while a screen that needs them is open. Expect a move to the right place, no crash on a missing name. (Tasks 3, 8)
3. Sending fails after a photo was placed. Expect name, steps, photo and position still there, and one upload for two tries. (Task 5)
4. Long names: a 30-letter partner and a 60-letter Dream at 320 wide and 200% text. Expect wrapping, with every button reachable. (Tasks 4 to 8, final check)
5. A phone in another time zone, or a settle day just changed. Expect dates and earliest arrival in the couple's zone, also in the days between two weeks. (Task 4)

---

### Task 1: Shared pieces, tabs and catching up

**Files:** Create `src/ui/{Screen,TextField,Row,WeekdayPicker,TimeField,ChoicePair}.tsx`, `assets/images/tabs/{today,dream,jar,us}{,@2x,@3x}.png`, `scripts/tab-icons.mjs`, `src/useSync.ts`; modify `src/ui/Button.tsx`, `app/(tabs)/_layout.tsx`, `src/screens/gallery/index.tsx`; test `__tests__/ui/forms.test.tsx`, `__tests__/ui/drift.test.ts`, `__tests__/tabs.test.tsx`, `__tests__/sync.test.tsx`

**Interfaces, produced:**

```ts
Screen(props: { title?: string; onBack?: () => void; onClose?: () => void; children: ReactNode; footer?: ReactNode })
TextField(props: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; error?: string; size?: 'body' | 'heading'; maxLength?: number; input?: TextInputProps })
Row(props: { label: string; detail?: string; value?: string; tone?: 'ink' | 'danger'; onPress?: () => void; end?: ReactNode; first?: boolean })
WeekdayPicker(props: { value: number; onChange: (weekday: number) => void })   // 0 = Sunday, shown Monday first as on the board
TimeField(props: { label: string; value: string; step?: 1 | 15; onChange: (hhmm: string) => void })
ChoicePair(props: { label: string; yours: ReactNode; theirs: ReactNode; partner: string; value: 'yours' | 'theirs'; onChange: (v: 'yours' | 'theirs') => void })
useSync(): void   // on opening and each return to the app: api('sync'), then the keys it can change; at most once a minute
```

- [ ] **Step 1: Write the failing tests.** `Screen`: one header, back and close at least 44, footer outside the scroll, scroll taps reach buttons with the keyboard open. `TextField`: named by its label, its error is read out and appears under it. `Row`: a button only with `onPress`. `WeekdayPicker`: seven choices read as full day names, one selected. `TimeField`: 18:07 with `step` 15 gives `'18:00'`, 18:53 gives `'19:00'`, 23:55 gives `'23:45'`. `ChoicePair`: a radio group; yours on `youSoft`, theirs on `partnerSoft`, the chosen one marked by more than colour. `Button` `danger`. Tabs: four, in order Today, Dream, Jar, Us, with our icons. `useSync`: runs on opening, not twice in a minute, a failure stays silent and reads still go on.
- [ ] **Step 2: Run** `npx jest ui/forms ui/drift tabs sync`. Expected: FAIL, modules not found.
- [ ] **Step 3: Implement.** `Screen` uses a `ScrollView` inside a `KeyboardAvoidingView` and leaves room for the tab bar only where there is one. `tab-icons.mjs` draws the PNGs from the paths in `Icon.tsx` with the installed Chromium, 26 points at 1x to 3x. Add the spacing check to `drift.test.ts` and see it fail once on purpose.
- [ ] **Step 4: Run** again, with the gallery test. Expected: PASS.
- [ ] **Step 5: Commit** `ui: screen, fields, rows and the tab bar`

### Task 2: Sign in

**Files:** Create `src/screens/signIn/{index,CodeBoxes}.tsx`; modify `app/sign-in.tsx`, `src/copy.ts`; test `__tests__/screens/signIn.test.tsx` (from `__tests__/signIn.test.tsx`)

- [ ] **Step 1: Write the failing tests:** Send stays off until the address looks right; the address is trimmed and lower-cased; six numbers sign in without another tap, once; a pasted "123 456" fills all boxes; a wrong code keeps the boxes, says so and lets you try again; **Send a new code** waits 30 seconds and counts down; the boxes are one field for VoiceOver with one-time-code autofill; demo buttons only in demo mode.
- [ ] **Step 2: Run** `npx jest screens/signIn`. Expected: FAIL.
- [ ] **Step 3: Implement** `D-SignIn` and `D-SignInCode`. One invisible input over six drawn boxes.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: sign in`

### Task 3: Pairing and starting alone

**Files:** Create `src/screens/pair/{AboutYou,Invite,Join,Paired}.tsx`, `src/pairedSeen.ts`, `app/onboarding/paired.tsx`; modify `app/onboarding/*.tsx`, `app/i/[code].tsx`, `app/_layout.tsx`, `src/routing.ts`, `src/copy.ts`; test `__tests__/screens/pair.test.tsx`, `__tests__/routing.test.ts`, `__tests__/rootLayout.test.tsx`, `__tests__/inviteLink.test.tsx`

**Interfaces, produced:** `EntryState` gains `pairedSeen: boolean`. `guardRedirect` becomes:

| Who | Where they belong |
| --- | --- |
| Signed in, no couple | `/onboarding`; `join` allowed; a saved invite opens `join` |
| Alone in a couple | tabs. `invite` and `join` allowed; the About you screen sends to `invite`; a saved invite opens `join` |
| With a partner, Paired not seen | `/onboarding/paired`, from anywhere |
| With a partner, Paired seen | tabs; the onboarding screens send to Today |

- [ ] **Step 1: Write the failing tests:** each line of the table; every invite problem (`invite_expired`, `invite_used`, `own_invite`, `couple_full`, `not_found`) shows its own sentence under the code and keeps the code; the code reads "KQ7M 4RTP" and is spoken letter by letter; sharing sends the link; **Start on my own for now** opens Today; the invite screen notices the partner within 5 seconds; `Paired` names the partner, **Choose our Dream** and **Later** both mark it seen; a name of 30 letters is allowed, 31 isn't; the settle time is sent on a quarter hour with the phone's time zone.
- [ ] **Step 2: Run** `npx jest screens/pair routing rootLayout inviteLink`. Expected: FAIL.
- [ ] **Step 3: Implement.** `Paired` uses `NightScreen` and `HalfRing`; the invite half ring is yours only.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: pairing and starting alone`

### Task 4: Reading Dreams

**Files:** Split `src/queries.ts` into `src/queries/{index,couple,favours,dreams,weeks}.ts`; create `src/dreamView.ts`, `src/dates.ts`, `src/photoUrl.ts`; test `__tests__/dreamView.test.ts`, `__tests__/dates.test.ts`, `__tests__/queriesData.test.tsx`, `__tests__/photoUrl.test.tsx`

**Interfaces, produced:**

```ts
useDreams(): Query<{ dreams: DreamRow[]; offers: DreamOfferRow[] }>
useWeeks(): Query<{ weeks: WeekRow[]; habitWeeks: HabitWeekRow[]; checkins: CheckinRow[]; feelings: WeekFeelingRow[] }>
useHabits(): Query<HabitRow[]>
usePhotoUrl(path: string | null): string | null       // signed for an hour, renewed before it ends

type DreamStage =
  | { kind: 'none' } | { kind: 'saved'; dream: DreamRow }
  | { kind: 'waiting' | 'asked' | 'reply'; dream: DreamRow; offer: DreamOfferRow; mine: DreamOfferRow | null }
  | { kind: 'active'; dream: DreamRow; taken: number; offer: DreamOfferRow | null };
dreamStage(rows, userId): DreamStage
nextStep(rows, userId, today): { you: Progress[]; partner: Progress[] }   // Progress = { habitId; name; count; target }
receipts(rows, dreamId, userId): { step: number; weekStart: string; you: string; partner: string; best?: string }[]   // newest first
arrival(couple, weeks, dream: { steps; taken }, today): string            // earliestArrival from @pact/core
sayDay(date: string, today: string): string                               // "Feb 7", with the year when it isn't this one
```

- [ ] **Step 1: Write the failing tests:** each stage from rows, including an own offer already answered; steps are counted from final weeks of this Dream only; counts above the target show as the target; a week still open after its last day isn't mixed with the new one; a habit without a week yet shows 0; arrival is `2027-02-07` for 8 steps, 2 taken, in the week starting `2026-12-28`, as on `D-Dream`; arrival in the days between two weeks and with the phone in another zone; a year change; signed URLs are renewed and never stored on disk.
- [ ] **Step 2: Run** `npx jest dreamView dates queriesData photoUrl`. Expected: FAIL.
- [ ] **Step 3: Implement.** `queries/index.ts` re-exports everything, so imports stay. `earliestArrival` gives the board's date; between two weeks, count from the next one.
- [ ] **Step 4: Run** the whole mobile suite. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: read dreams and weeks`

### Task 5: New dream

**Files:** Create `src/screens/dreamNew/{index,Name,PlacePhoto,Steps,Counting,Sign,draft}.ts(x)`, `src/choosePhoto.ts`, `src/ui/CountingHabits.tsx`, `app/dream/new.tsx`; modify `app.json` (photo and camera sentences), `src/copy.ts`; test `__tests__/screens/dreamNew.test.tsx`, `__tests__/choosePhoto.test.ts`

**Interfaces, produced:** `choosePhoto(from: 'library' | 'camera'): Promise<{ uri: string } | 'cancelled' | 'denied'>`; `CountingHabits(props: { habits: HabitRow[]; busy: string | null; onToggle: (id: string) => void })`; `saveDraft(draft, couple, userId): Promise<{ picture: PicturePayload }>`, which uploads at most once per photo.

- [ ] **Step 1: Write the failing tests:** Next is off without a name; a postcard sets its picture, name and steps (Lisbon 8, concert 6, dinner 4, sofa 12) but never replaces a name you typed; own photo keeps its position and zoom back and forth through all steps and in what is sent; steps stop at 4 and 12 and the earliest arrival follows; 4, 8 and 12 as shortcuts; decisions 4 and 5; with habits, none picked reads "Pick at least one"; sending calls `saveDream`, then `sendDreamOffer` with `seenOfferId: null`, and a retry after a failed send doesn't save a second Dream; Review Focus 3; **See our path** opens the Dream tab; camera refused shows its line.
- [ ] **Step 2: Run** `npx jest screens/dreamNew choosePhoto`. Expected: FAIL.
- [ ] **Step 3: Implement** the boards. The picture sentence in `app.json` changes to "Pact uses your photos for your Dream and your check-ins."
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: new dream`

### Task 6: The Dream tab

**Files:** Create `src/screens/dream/{index,Path,ToTakeStep,Receipts,HowItWorks,Waiting,Saved}.tsx`, `src/screens/dreamList/index.tsx`, `src/screens/dreamCounting/index.tsx`, `app/(tabs)/dream.tsx`, `app/dream/{list,counting}.tsx`; test `__tests__/screens/dream.test.tsx`

- [ ] **Step 1: Write the failing tests:** loading, couldn't load with **Try again**, and content kept with the offline line; `none` with and without a partner (`D-DreamEmpty`, `D-SoloDream`); `saved`; `waiting` with **Change it**, and **Take it back** only for its maker; `asked` and `reply` as a violet card that opens the answer; `active`: "2 of 8 steps", arrival, both panels, receipts, how it works; a tapped step says its week; no counting habit gives "Pick a habit that counts" in your panel and "Picking habits" in theirs; **Change habits** shows only your own and says when switching one off begins; "Dream 2" opens the list with the current, saved and reached ones; the panels stack at the largest text; the path reads "2 of 8 steps taken. Next, step 3."
- [ ] **Step 2: Run** `npx jest screens/dream.test`. Expected: FAIL.
- [ ] **Step 3: Implement.** A reached Dream in the list is a plain row until D6 builds its page. List and counting habits open as `formSheet`.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: the dream tab`

### Task 7: Agreeing on a Dream

**Files:** Create `src/screens/dreamAnswer/{index,Ask,Reply,Agreed,Sent}.tsx`, `src/screens/dreamEdit/{index,fields}.tsx`, `app/dream/{answer,edit,suggest}.tsx`; test `__tests__/screens/dreamAnswer.test.tsx`, `__tests__/screens/dreamEdit.test.tsx`

**Interfaces, produced:** `mixOffers(mine, theirs, picks: Partial<Record<'name' | 'picture' | 'steps', 'yours' | 'theirs'>>)`, giving the version to send. Rows appear only for what differs; theirs is chosen at first.

- [ ] **Step 1: Write the failing tests:** Ask: **Say yes** agrees to exactly the offer on screen; Suggest: an unchanged form reads **Say yes as it is** and agrees, a changed one sends with the optional line of at most 80; Reply: all theirs agrees, any of yours sends back, the note is shown; the Dream starts only after both agree; Agreed: **Pick my habits** and **Later**; Edit: name and picture save at once, a new number reads "Suggest 10 steps to Sam", can't go below the steps taken plus one, and both changes together do both; someone alone or with a saved Dream saves the number directly; Review Focus 1: `changed` reloads and shows the new version with its sentence; a partner's photo is shown and sent back unchanged.
- [ ] **Step 2: Run** `npx jest screens/dreamAnswer screens/dreamEdit`. Expected: FAIL.
- [ ] **Step 3: Implement.** Agreed and Sent use `NightScreen`. Two steps that must both happen (name, then number) say which one didn't go through.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: agree on a dream`

### Task 8: Favours, Jar, Us and settings

**Files:** Create `src/screens/{favours,jar,us,settingsSchedule,settingsNotify,settingsAccount}/index.tsx`, `src/screens/settingsAccount/{Leave,Delete}.tsx`, `app/(tabs)/{jar,us}.tsx`, `app/settings/{schedule,notifications,account,leave,delete}.tsx`; delete `app/settings.tsx`; modify `app/favours.tsx`, `src/copy.ts`; test `__tests__/screens/{favours,jar,us,settings}.test.tsx`

- [ ] **Step 1: Write the failing tests.** Favours: the four sections, removed ones hidden; saying yes moves a row; a money word keeps the text, turns Add off and says "Favours are never about money."; 40 letters at most; one already on the menu isn't added twice; removing asks first. Jar: `D-JarEmpty`, `D-SoloJar`. Us: `D-UsEmpty`, `D-SoloUs`, "Playing together since October", decision 15, the four rows with their values. Schedule: Save is off until something changes; "From next week: Saturday 10:00" while the running week keeps its own time. Notifications: a switch moves at once and goes back with a line if saving fails; the reminder takes any minute. Account: change name; sign out; leaving names the partner and the Dream, **Stay** first; no leaving when alone; deleting only with DELETE typed, once, and then signs out; Review Focus 2.
- [ ] **Step 2: Run** `npx jest screens/favours screens/jar screens/us screens/settings`. Expected: FAIL.
- [ ] **Step 3: Implement.** Settings rows live on Us, so there is no separate Settings page. Leave and Delete are `formSheet` routes.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: favours, jar, us and settings`

### Task 9: The last old look goes

**Files:** Delete `src/ui.tsx`, `src/SchedulePicker.tsx`; create `src/screens/today/index.tsx`, `src/ui/LoadFailed.tsx`; modify `app/(tabs)/today.tsx`, `app/_layout.tsx`, `src/schedule.ts`, `src/copy.ts`, `docs/demo.md`, `design.md`, `PROJECT_STRUCTURE.md`, `product_plan.md` 9.1; test `__tests__/screens/today.test.tsx`, `__tests__/ui/drift.test.ts`, `__tests__/copy.test.ts`

- [ ] **Step 1: Write the failing tests:** Today as in decision 14; `drift` covers `app/`; no file imports `src/ui.tsx`; no key in `copy.ts` is unused.
- [ ] **Step 2: Run** them. Expected: FAIL.
- [ ] **Step 3: Implement,** and remove what became unused. The partner switch for demo mode moves to Us.
- [ ] **Step 4: Update the docs:** decisions above into `design.md` (2.5, 5.6, 5.7, 6, 7), the tree, and D2's test line ticked.
- [ ] **Step 5: Commit** `mobile: pairing, dream, favours and settings`

## Final check

- [ ] Core and mobile suites, `npx tsc --noEmit` and the iOS export, at the same time. Expected: all pass, one bundle, four `.ttf` files.
- [ ] Local Supabase: play the whole journey once against the real API with two people, in Chromium: sign in, pair, new Dream with a photo, suggest, reply, agree, favour, schedule, leave, delete. Then the API suite. If Docker can't run here, say so, and check the calls against the action schemas in a test instead.
- [ ] Look at every screen beside its board at 390 in light and dark, at 320, and with text at 200%. Go through the skill's "native slop" list. Send the user the pictures.
- [ ] One independent review of the whole branch, then fix what matters.

**Only on a real iPhone:** the tab bar's glass, sheets, the time picker, code autofill, the camera, the photo drag inside a scrolling page, VoiceOver.

## Not in D2

- Making habits, the full Today, the date strip and showing habits to a new partner (D3).
- Jar actions and settle-up (D4). Notifications themselves (D5). Our weeks, the partner's habits, past Dream pages, arriving (D6).
