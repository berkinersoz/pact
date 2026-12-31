# Pact D3: New Habit and Today Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One partner makes a habit, the other seals it or suggests a change, and both check in all week from Today. Someone alone can start first and show their habits when a partner joins.

**Architecture:** As in D2: thin routes, one folder per screen in `src/screens/`, reads through `src/queries/`, writes through `useApiMutation`. Everything Today shows comes from plain functions in `src/habitView.ts` and `src/habitOffers.ts`, tested without drawing. A check-in changes the cached week at once and takes back only itself when saving fails. The database and the API don't change.

**Tech Stack:** Expo SDK 58, Expo Router, React Query, Reanimated 4, AsyncStorage, jest-expo, Testing Library. No new package.

**Spec:** `design.md` 2.6, 3, 5.1, 5.2, 5.3, 5.5, 6, 7, 8, 9 and 11 (D3); `product_plan.md` 3, 5.2, 7 and 8; `PROJECT_STRUCTURE.md`. Boards, read live and never written to: `D-Today`, `D-TodayDark`, `D-TodayDone`, `D-TodayEmpty`, `D-TodayLoading`, `D-TodayOffline`, `D-TodaySolo`, `D-SoloEmpty`, `D-TodayAsking`, `D-TodayWaiting`, `D-TodaySuggested`, `D-Habit-1` to `-9`, `D-Solo-1` to `-4`, `D-PartnerHere`, `D-SealAsk`, `D-SealDone`, `D-HabitSuggest`, `D-HabitSent`, `D-HabitReply`, `D-HabitAgreed`, `D-HabitRest`, `D-HabitDetail`, `D-HabitEdit`, `D-HabitEnd`, `D-DayEdit`, `D-AddPhoto`.

## Global Constraints

- iOS first; Android uses the same layout. Light and dark follow the phone. Everything runs in Expo Go for SDK 58.
- App text is English only, in `src/copy.ts`, and passes the banned-word test. Every key is used. Use the partner's name, and "they" for them.
- No colour, font or spacing literal outside `theme.ts` and `src/ui/art/`; the drift test checks it.
- Touch targets at least 44 by 44. `minHeight`, never `height`, on anything that holds text. Main buttons stay reachable at the largest text and with the keyboard open.
- Limits come from `@pact/core`: `TEXT_MAX` 40, `LINE_MAX` 80, `MAX_HABITS` 3, target 1 to 7.
- What was typed stays when saving fails. A button can't be pressed twice while it saves. Every enabled control does what it says.
- Each special case on Today is one line, one card or one seal. Never a new section.
- Work on `claude/vibrant-keller-fhqa5y`. Don't push to `main`.

## Checked before writing this plan

- **The API has every action:** `createHabit`, `sendHabitOffer`, `sealHabit`, `updateHabit`, `endHabit`, `checkIn`, `undoCheckIn`. `habit_offers` is readable by the couple, but the app has no hook for it yet.
- **`endHabit` deletes a waiting or resting habit** (take it back, let it go) and ends an active one, whose week still settles.
- **A new number or favour on a sealed habit holds from the next week,** once the partner seals it. Wording, reminder and the Dream switch need no seal. Wording can't change while the partner's suggestion is open.
- **Sending the agreed values again withdraws an open change** of a sealed habit.
- **`checkIn` keeps the first photo of a day.** A second one is ignored; undoing the check-in deletes it.
- **`createHabit` isn't safe to repeat:** if the answer gets lost, a second try makes a second habit.
- **A habit made alone after settle-up opens starts tomorrow,** so its first day can lie ahead.
- **`useWeeks` has check-ins of the last two weeks only.** A total and a long history need their own read.
- **An overlay inside a tab stays under the phone's tab bar,** so the amber wipe needs a route of its own.

## Decisions the spec leaves open

1. **A habit's name is its first blank with a capital:** "Read 10 pages". The boards also use short names ("Morning walk") and nouns ("28 walks"), which nobody types in. Totals say "check-ins".
2. **Tapping a date opens that day's sheet (`D-DayEdit`),** because the calendar comes in D6. Only today and earlier days since the week began can be tapped. In D6 the date opens the calendar, and the sheet moves behind **Fill in this day**.
3. **Last week can still be filled in until it settles.** While it is open, one line under the dates says "Last week is open until Monday at 12:00" and opens its last day. The day sheet has back and next, within open weeks.
4. **A short tap on a seal, or on a row's words, opens habit details.** On the boards details open only after a check-in, so an unfinished habit couldn't be edited. For VoiceOver it is a second action, "Details".
5. **The wipe and the done screen are one transparent route, `habit/done`,** which covers the tab bar. It opens at once. If saving fails it closes, the seal is white again and the toast says "Couldn't save. Tap to try again."
6. **The shown count stops at the target.** After a fourth of three it still says "3 of 3", with "One more than you promised." The total in details counts every check-in.
7. **The list replaces the seals** on screens under 360 wide or with text over 1.2 times, as D1 decided. **Collapse** is hidden there.
8. **The partner's requests are one violet card, oldest first.** With more waiting it adds "2 more after this".
9. **A resting habit is a seal at the end of the row** that opens `D-HabitRest`. It takes none of the three places.
10. **With three habits, New habit stays and explains:** "Three habits at a time. End one to make room." A greyed button wouldn't say why.
11. **The Dream card's "Two good weeks" are yours and your partner's.** Once one of you has kept every counting habit it reads "One more good week"; once both have, "Step 3 is yours at settle-up on Sunday". Names are free text, so it says "**step 3** toward A weekend in Lisbon".
12. **One unfinished sentence is kept on the phone for each person.** It is deleted once the habit is made.
13. **Reminders are saved now and sent from D5 on.** A new one starts at the person's own reminder time from settings.
14. **A wording change saves right away; a new number or favour goes to the partner.** One **Save** does both, and the text above it says which part waits.
15. **After Paired, someone with habits goes to `D-PartnerHere` first.** Closing it leaves one card on Today, "Show Sam your habits". Each habit starts with a different favour that you both already said yes to; without any it asks for one.
16. **Left out:** the note card in details (Cheers is on hold), "See your weeks together" and `D-SamHabit` (D6), the settle-up card and "This week settled on Monday" (D4).

## Review Focus

1. The answer to **Make it a promise** gets lost and the person tries again: there is still one habit. (Task 4)
2. The partner joins, or leaves, while the sentence is being written: nothing typed is lost, and the flow gains or loses its favour blank. (Task 4)
3. **+**, undo and **+** tapped quickly, before the first save returns: the last tap decides, and nothing is sent for a check-in that has no id yet. (Task 2)
4. Midnight passes, or the phone is in another time zone: the check-in goes to the couple's day that was on screen. (Task 2)
5. The partner answers, takes back or changes a habit while it is open on this phone: the new version is shown with one sentence, and nothing unseen is sealed. (Task 5)

---

### Task 1: What Today needs to know

**Files:** Create `src/habitView.ts`, `src/habitOffers.ts`, `src/useHabitWorld.ts`, `src/queries/habits.ts`; modify `src/queries/{index,dreams}.ts` (move `useHabits`), `src/useFollow.ts`, `src/copy.ts`, `test-world.ts`, `test-rows.ts` (`habitOfferRow`); test `__tests__/habitView.test.ts`, `__tests__/habitOffers.test.ts`, `__tests__/queriesData.test.tsx`, `__tests__/follow.test.tsx`

**Interfaces, produced:**

```ts
// queries/habits.ts: both keys start with queryKeys.habits
useHabitOffers(): UseQueryResult<HabitOfferRow[]>                       // every status, newest first
useHabitHistory(habitId: string): UseQueryResult<{ total: number; days: string[] /* last 12 weeks */; kept: number; weeks: number }>
// useHabitWorld.ts: DreamWorld plus offers and favours, same { world, failed, stale, retry }
type HabitWorld = DreamWorld & { habitOffers: HabitOfferRow[]; favours: FavourRow[] };
// habitView.ts
type HabitState = 'sealed' | 'alone' | 'unshown' | 'asking' | 'waiting' | 'idea' | 'resting';
habitState(h: HabitRow, w: HabitWorld): HabitState
habitName(h: { what: string }): string
myHabits(w: HabitWorld, on?: string): HabitView[]                       // active (and ended, until its week is over), waiting, resting
type Ask = { kind: 'seal' | 'reply' | 'change'; habit: HabitRow; offer: HabitOfferRow; mine: HabitOfferRow | null };
asks(w: HabitWorld): Ask[]                                              // open offers from the partner, oldest first
placesLeft(w: HabitWorld): number
weekStrip(w: HabitWorld): { date: string; day: number; name: string; today: boolean; canOpen: boolean }[]
openDays(w: HabitWorld): string[]                                       // days up to today in weeks still open
doneLine(count: number, target: number): string
// habitOffers.ts
type Terms = { target: number; cue: string; favourId: string };
differences(mine: Terms, theirs: Terms): (keyof Terms)[]
mixTerms(mine: Terms, theirs: Terms, picks: Partial<Record<keyof Terms, 'yours' | 'theirs'>>): Terms
```

`HabitView` grows by `state`, `checkinId?`, `photoPath?` and `startsOn?`; `waiting` keeps its shape.

States: `alone` and `unshown` are active and unsealed without an open offer, without and with a partner. `asking` is the same with your own offer open. `waiting` and `idea` can't be checked in. A sealed habit with a change on its way stays `sealed`.

- [ ] **Step 1: Write the failing tests.** State: one test for each row above. Count: only check-ins from `first_day` to the end of the week, stopped at the target; "Short first week" when the week's target is under the habit's own; an ended habit still shows until its week is over; `startsOn` when the first day is ahead. Asks: a first offer is `seal`; one that answers yours is `reply`; one on a sealed habit is `change`; your own never appear. `placesLeft` counts waiting and active, not resting. Strip: seven dates of the open week, only up to today open; `openDays` includes last week until its status is `final`. `doneLine`: `(1,3)` "Two more to go", `(2,3)` "One more to go", `(3,3)` and `(4,3)` "Your week is kept". History: total is an exact count, not the number of rows read. Follow: habits and offers are read every 15 seconds while an offer of yours is open, and not otherwise.
- [ ] **Step 2: Run** `npx jest habitView habitOffers queriesData follow`. Expected: FAIL.
- [ ] **Step 3: Implement.** "More to go" is written for one to six in words. Read the total with `count: 'exact', head: true`.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: read habits and offers`

### Task 2: Today

**Files:** Rewrite `src/screens/today/index.tsx`; create `src/screens/today/{Header,DateStrip,Habits,Requests,DreamLine,Skeleton}.tsx`, `src/useCheckIn.ts`, `src/habitList.ts`; modify `src/ui/{HabitCarousel,HabitRow,HoldSeal}.tsx`, `src/screens/gallery/index.tsx`; test `__tests__/screens/today.test.tsx`, `__tests__/checkIn.test.tsx`, `__tests__/ui/{habits,hold}.test.tsx`

**Interfaces, produced:**

```ts
useCheckIn(): { done(h: HabitView, date: string): void; undo(h: HabitView, date: string): void; failed: { retry(): void } | null; dismiss(): void }
readCollapsed(userId: string): Promise<boolean>; writeCollapsed(userId: string, on: boolean): Promise<void>   // pact.habitList.<userId>
// HabitCarousel and HabitRow
onDone(id: string, from: { x: number; y: number; size: number }): void    // the seal's middle in the window
onOpen(id: string): void                                                  // a tap under 250 ms, or the "Details" action
onPhoto?(id: string): void
```

- [ ] **Step 1: Write the failing tests for `useCheckIn`:** done, **+** and undo change the count by one before the API answers; `checkIn` gets the date that was on screen; a failed save takes back only that check-in while another habit's stays; `retry` sends the same date again; undo during a save waits for its id; done, undo, done in a row ends as done with no call for an unknown id; `week_finalized` and `date_out_of_range` show their own sentence and offer no retry.
- [ ] **Step 2: Write the failing tests for Today:** the four states; no habits in a couple (`D-TodayEmpty`) and alone (`D-SoloEmpty`); `waiting`, `idea` and `resting` can't be held or ticked, while `alone`, `unshown` and `asking` can; their second line reads "Your half is sealed" or "Waiting for Sam's half"; Collapse is remembered after a restart; under 360 wide there is a list and no Collapse; a fourth habit gets the sentence and no flow; every Dream line in decision 11, "Pick a habit that counts" when you have none, and the invite card when alone; the last-week line and its city when the phone is elsewhere; offline line and toast; the partner's card opens the right screen; take back asks first; Review Focus 3 and 4.
- [ ] **Step 3: Run** `npx jest screens/today checkIn ui/habits ui/hold`. Expected: FAIL.
- [ ] **Step 4: Implement.** Change the `weeks` cache with a row whose id starts with `saving:`. Queue the calls of one habit and day. A half outline is drawn on every unsealed seal, over `HoldSeal` too. `HoldSeal` tells a tap from a hold let go early, which does nothing.
- [ ] **Step 5: Run** again. Expected: PASS.
- [ ] **Step 6: Commit** `mobile: today`

### Task 3: Done, an earlier day, a photo

**Files:** Create `src/screens/habitDone/index.tsx`, `src/screens/day/index.tsx`, `src/screens/checkinPhoto/index.tsx`, `app/habit/{done,photo}.tsx`, `app/day/[date].tsx`; modify `app/_layout.tsx`; test `__tests__/screens/{habitDone,day,checkinPhoto}.test.tsx`, `__tests__/tabs.test.tsx`

`habit/done?id&x&y&size` is a `transparentModal` with `animation: 'none'`; `day/[date]` is a sheet; `habit/photo?id&date` is a full screen.

- [ ] **Step 1: Write the failing tests.** Done: ring, line and "2 of 3 this week. Sam can see it too." agree with the count that includes this check-in; alone, the second sentence is gone; seven days with yours filled; the extra-check-in line; a failed save closes it; the row's **+** never opens it. Day: title "Tuesday 29"; one row for each habit of yours that ran that day, "Done on Tuesday" or "A rest day"; **+** and undo for that date; before the habit's first day the row says "Started later" without a button; back and next stay inside `openDays`; a week that settles meanwhile says so. Photo: library or camera, preview in the frame with the date, **Add to today** or **Add to Tuesday**, "Only you and Sam see it."; upload then `checkIn` with `photoPath`; a failed upload keeps the photo and isn't uploaded twice; with a photo already there it is shown without **Choose another**.
- [ ] **Step 2: Run** `npx jest screens/habitDone screens/day screens/checkinPhoto tabs`. Expected: FAIL.
- [ ] **Step 3: Implement.** Reuse `Wipe`, `NightScreen`, `WeekRing`, `usePhotoChoice`, `uploadProof` and `usePhotoUrl`. The camera button sits beside **Undo** on a done seal, on a done row and in the day sheet.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: habit done, earlier days and photos`

### Task 4: New habit

**Files:** Create `src/screens/habitNew/{index,Start,Blanks,ReadBack,Settings,Promise,Sealed}.tsx`, `src/screens/habitNew/draft.ts`, `src/habitDraft.ts`, `src/ui/{FavourPicker,SealPromise,RepeatField}.tsx`, `src/habitIdeas.ts`, `app/habit/new.tsx`; modify `src/ui/Screen.tsx` (`bar`: content that sits on the keyboard); test `__tests__/screens/habitNew.test.tsx`, `__tests__/habitDraft.test.ts`, `__tests__/ui/forms.test.tsx`

**Interfaces, produced:**

```ts
type FavourChoice = { id: string } | { title: string };                   // as the API takes it
type Draft = { what: string; cue: string; identity: string; favour: string; target: number; reminder: string | null; counts: boolean };
firstEmpty(d: Draft, alone: boolean): 'what' | 'cue' | 'identity' | 'favour' | null
favourChoice(title: string, menu: FavourRow[]): FavourChoice              // a title on the menu gives its id
readDraft(userId): Promise<Draft | null>; writeDraft(userId, d: Draft | null): Promise<void>   // pact.habitDraft.<userId>
<FavourPicker value menu partner onChange />   <RepeatField value onChange detail? />
<SealPromise what cue identity who: 'you' | 'partner' label onSealed busy footer? />   // hold, or "Tap instead"
```

Ideas are the ones on the boards, word for word. Favour ideas: what you both said yes to, then presets.

- [ ] **Step 1: Write the failing tests:** next is off until a blank has text; 40 characters at most; an idea fills the blank; tapping a part of the sentence opens its blank; the reader line only when the habit is about reading ("read", "book", "page"); three blanks, no favour and no Dream switch when alone; a favour not on the menu shows "Waiting for Sam's yes", a money word stops it; read back shows the whole promise; settings start at 4, reminder on, Dream switch on only with a Dream; the button says **Create habit** and leads to the seal; hold and **Tap instead** each send once; alone it ends with "You start today", or "You start tomorrow" when that is so, and **Invite your partner**; closing keeps the draft, opening again goes to the first empty blank, making the habit deletes it; `limit_exceeded` shows its sentence; Review Focus 1: after a network failure the next try first reads the habits, and one with the same three texts made since the first try counts as sent; Review Focus 2: `changed` reads the couple again, keeps everything and asks for the favour, or drops it.
- [ ] **Step 2: Run** `npx jest screens/habitNew habitDraft ui/forms`. Expected: FAIL.
- [ ] **Step 3: Implement.** One route with its own steps, like `dreamNew`, with the edge swipe off. The wipe plays only after the save succeeded; until then the seal stays full and busy.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: new habit`

### Task 5: Sealing, suggesting, resting

**Files:** Create `src/screens/habitAnswer/{index,Ask,Suggest,Reply,Change,Ending}.tsx`, `src/screens/habitRest/index.tsx`, `src/useHabitAnswer.ts`, `app/habit/{answer,rest}.tsx`; move `src/screens/dreamAnswer/Bubble.tsx` to `src/ui/`; test `__tests__/screens/{habitAnswer,habitRest}.test.tsx`

**Interfaces:** consumes `asks`, `differences`, `mixTerms`, `SealPromise`, `FavourPicker`, `ChoicePair`. Produces `useHabitAnswer(ask: Ask, onChanged: () => void): { done: 'sealed' | 'sent' | null; problem: string | null; busy: boolean; seal(): void; send(t: { target: number; cue: string; favour: FavourChoice }, note?: string): void }`.

- [ ] **Step 1: Write the failing tests.** Ask: seals exactly the offer on screen; only **Suggest a change** beside it, no "no". Suggest: what and who can't be changed; unchanged it reads **Seal it as it is** and seals; changed it sends with a line of at most 80. Reply: a row only for what differs, theirs chosen at first; all theirs reads **Seal it with Sam's idea**; any of yours reads **Send back to Sam**; works for your habit and for theirs. Change of a sealed habit: old beside new, "It starts on Monday". Endings: "Sam stretches…" is never built from free text, it says "It's a promise" with the sentence and "Starts today" or the short first week; sent says "Your half is already sealed" only for your own habit. Rest: **Ask Sam again** sends the same terms and restarts the seven days; **Change it first** opens edit; **Let it go** asks first; with three habits already it says to end one. A favour no longer on the menu asks for another. Review Focus 5: `changed` shows the new version with its sentence; a taken-back habit shows "Nothing to answer here".
- [ ] **Step 2: Run** `npx jest screens/habitAnswer screens/habitRest`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: seal and suggest habits`

### Task 6: The partner joins

**Files:** Create `src/screens/habitShow/index.tsx`, `app/habit/show.tsx`; modify `src/screens/pair/Paired.tsx`, `src/screens/today/Requests.tsx`; test `__tests__/screens/{habitShow,pair,today}.test.tsx`

- [ ] **Step 1: Write the failing tests:** only habits in state `unshown`; "3x a week, 5 check-ins so far"; a different agreed favour for each, **Change** opens the picker; without an agreed favour **Send to Sam** waits for a choice; it sends one offer for each habit with `seenOfferId: null`; when the second one fails, the first is not sent again and the sentence says how many are left; Paired leads here only with such habits, else as before; after closing, Today has the card until all are sent; check-ins go on throughout.
- [ ] **Step 2: Run** `npx jest screens/habitShow screens/pair screens/today`. Expected: FAIL.
- [ ] **Step 3: Implement.** Send one after the other, not together.
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: show habits to a new partner`

### Task 7: Habit details, edit, end

**Files:** Create `src/screens/habitDetail/{index,History}.tsx`, `src/screens/habitEdit/{index,End}.tsx`, `app/habit/{[id],edit,end}.tsx`; test `__tests__/screens/{habitDetail,habitEdit}.test.tsx`

- [ ] **Step 1: Write the failing tests.** Details: sentence, "3x a week, any days", total with "Since October 19", 12 weeks by weekday starting on the couple's first day of the week, this week, weeks kept "8 of 10" without the running week, favour with **Open Jar**; no favour card and no Jar when alone; a first week without numbers says "Your first week"; the grid is read as one sentence; an unknown or ended habit says so. A change on its way: "Your change is with Sam" with **Keep it as it was**, which sends the agreed values. Edit: wording, reminder and Dream switch save at once; number or favour goes to the partner and says "It starts on Monday, and this week stays as it is."; both together do both, with the offer's fresh id, and say which one didn't go through; alone the number saves directly; with the partner's idea open, **Edit** opens the answer; nothing changed closes without a call. End: asks in a sheet, names the total, this week still settles; the habit stays on Today until the week is over, marked "Ends with this week".
- [ ] **Step 2: Run** `npx jest screens/habitDetail screens/habitEdit`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** again. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: habit details and editing`

### Task 8: Loose ends and documents

**Files:** Modify `src/screens/dreamNew/Counting.tsx` (**New habit for this dream**), `src/ui/CountingHabits.tsx` (`habitName`), `src/copy.ts` (`today.soon` goes), `src/screens/gallery/index.tsx`, `design.md`, `PROJECT_STRUCTURE.md`, `product_plan.md` if a rule reads differently; test `__tests__/screens/dreamNew.test.tsx`, `__tests__/copy.test.ts`

- [ ] **Step 1: Write the failing test:** the third step of New dream opens the sentence and comes back with its name, picture and steps still there, and the new habit in the list.
- [ ] **Step 2: Run** `npx jest screens/dreamNew copy`. Expected: FAIL.
- [ ] **Step 3: Implement,** then write decisions 1 to 16 into the matching sections of `design.md`, tick D3, and compare the tree with the real folders.
- [ ] **Step 4: Run** the whole mobile suite. Expected: PASS.
- [ ] **Step 5: Commit** `mobile: new habit and today`

## Final check

- [ ] Core and mobile suites, `npx tsc --noEmit` and the iOS export, at the same time. Expected: all pass, one bundle, four `.ttf` files.
- [ ] Local Supabase, two people in Chromium against the real API: start alone, check in, partner joins, show habits, seal, new habit, suggest, reply, agree, check in and undo, an earlier day, a photo, offline and back, rest after seven days (move `sent_at` in the database), edit, end. Then the API suite. If Docker can't run here, say so, and check the calls against the action schemas in a test instead.
- [ ] Look at every screen beside its board at 390 in light and dark, at 320, and with text at 200%. Send the user the pictures.
- [ ] One independent review of the whole branch, then fix what matters.

**Only on a real iPhone:** how the hold feels and a tap beside it, haptics, the wipe over the tab bar, the bar above the keyboard, the swipe between habits, the camera, VoiceOver.

## Not in D3

- Settle-up, its card on Today, favours marked done (D4). Reminders and notifications being sent (D5). The calendar, past weeks and the partner's habits (D6).
