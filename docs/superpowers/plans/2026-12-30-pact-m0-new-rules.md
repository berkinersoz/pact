# Pact M0 "New rules" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the first plan's weekly pact with the new rules in the rules package, database and API: habits sealed once that carry over, one favour per slipped habit, and a Dream of 4 to 12 steps with no deadline.

**Architecture:** `packages/core` keeps every rule that is a calculation. Postgres functions make each state change atomic under the couple's row lock. A habit row holds the values both partners agreed on; each week takes a **snapshot** of them (`habit_weeks`), so "a change applies from the next week" needs no extra bookkeeping. Anything waiting for the other partner is an **offer**: one version of the values, already sealed by its sender.

**Tech Stack:** TypeScript 5, Vitest 5, date-fns 4 with `@date-fns/tz`, zod 4, Supabase (Postgres 17, Edge Functions on Deno), Expo SDK 58 with jest-expo.

**Spec:** `product_plan.md` sections 3, 7, 8 and 9. `design.md` only decides which screens come later (D0 to D6). `PROJECT_STRUCTURE.md` decides where files go.

> **Changed after M0:** reactions (`react`, the `reactions` table) and the `is_premium` column were removed too, because the new design doesn't use them.

## Global Constraints

- App and API text is English only. Never use: behind, missed, late, failed, lazy, "still haven't", or money and gambling words.
- Each partner has at most **3** habits. What, when or where, who, and a custom favour: 1 to **40** characters each. Weekly target: **1 to 7**.
- A line with a suggestion, a jar memory and a best moment: up to **80** characters. The first is in the plan; the other two are the limits on boards `D-JarKeep` and `D-Settle-3`.
- A waiting habit rests **7 days** after the last answer. A Dream name is 1 to **60** characters, with **4 to 12** steps, default **8**.
- A week is 7 dates ending on the settle day in the couple's timezone. It becomes final when both confirm, or **18 hours** after settle-up opens. For someone on their own it closes at the settle time.
- Every write goes through the `api` function. Clients only read, under RLS. SQL functions are executable by `service_role` only and pin `search_path`.
- SQL never calls `now()` for a rule. It receives `p_now` and `p_today`, so tests can pin the clock.
- Lock order in every SQL function: couple, then week, then the rest.
- Every feature is open to every couple. The `is_premium` column stays, but nothing reads it.
- Don't push to `main` or `feat/core-loop`.

## Decisions this plan makes

The spec leaves these open. The user should confirm the first four.

1. **Old screens go now.** The weekly pact, check-in, rescue, settle-up, Dream and history screens call API actions that stop existing. Task 1 replaces them with one placeholder. Sign-in, pairing, favours and settings keep working. New screens come in D0 to D6.
2. **No old data is converted.** Migration `0010` stops with an error if `pacts` holds any rows, and otherwise drops the old game tables. A local database needs `npx supabase db reset`.
3. **Rescue leaves the backend; reactions stay.** A rescue cancelled "the" forfeit of a person's week, and that no longer exists. The code stays in git history. `react` only needs check-ins, so it stays, unused.
4. **No limit on favours.** Each slipped habit owes one, so a week can add six. `settleWeek` is the only place a limit would go.
5. **Counting toward the Dream:** turning it on applies to this week; turning it off applies from the next, so a slipping habit can't be switched off to save the week.
6. **A new settle day can leave up to 6 days between two weeks.** Weeks always have 7 days and never overlap. There are no check-ins in the gap.
7. **A favour taken off the menu and not replaced:** the habit goes on and owes nothing until both agree on a new one.
8. **A Dream agreed after a week's last day** earns no step for that week, even if the week isn't final yet.
9. **Leaving:** `D-SetLeave` says "you both keep your history". The shared couple becomes a read-only archive for both. The partner who stays gets a new couple of one, with copies of their running habits. A later partner therefore never sees the earlier couple's history.

## Review Focus

1. **The scheduler was down for two weeks.** The next request opens and settles the weeks in between, in order, with no duplicate jar entries. Test in Task 7.
2. **Owner edits a habit while the partner presses the seal.** The partner never seals a version they didn't see: `409 changed`. Test in Task 5.
3. **Monday morning, last week not final yet.** Sunday's check-in goes to last week and Monday's to the new week. Test in Task 4.
4. **Both people started alone, then one joins the other.** Neither loses habits or check-ins. Test in Task 8.
5. **A habit sealed during settle-up, or after the week is final.** During: it joins with a target of 1. After: it starts with the next week. Test in Task 5.

## File Structure

```
packages/core/src/  time.ts (+ weeksToOpen)   habits.ts (replaces rules.ts)
                    settlement.ts (rewritten) dream.ts (replaces season.ts)  presets.ts
supabase/migrations/
  0010_new_rules.sql        drop the first plan's game, new tables, RLS
  0011_weeks_and_habits.sql open weeks, start habits, check in
  0012_offers.sql           habit offers: send, seal, rest, end
  0013_dreams.sql           Dream offers
  0014_settle.sql           confirm, finalise, jar, feelings
  0015_leave_and_join.sql   leave, archive, join with habits
supabase/functions/api/
  sync.ts                   syncCouple(): brings a couple up to date
  settle.ts (rewritten)     snapshot, preview, finalise
  favours.ts                resolveFavour(): an existing or a new favour
  actions/*.ts              one file per action
supabase/tests/  habits, offers, dreams, settle, leave, sweep (.test.ts)
apps/mobile/     first-plan screens removed; new action names and row types
```

### Data model (created in Task 3)

| Table | Columns |
| --- | --- |
| `couples` | + `ended_at timestamptz` |
| `members` | + `reminder_time time default '19:00'`, `notify jsonb` default `{"habits":true,"checkins":true,"favours":true,"weeks":true}` |
| `past_members` | `couple_id`, `user_id` (cascade), `display_name`, `left_at`; PK both ids |
| `favours` | `forfeit_items` renamed; `vetoed_by` becomes `removed_by`; view `active_favours` |
| `dreams` | `id`, `couple_id`, `name`, `steps` 4..12 default 8, `picture_kind` postcard/photo, `postcard`, `photo_path`, `photo_x`, `photo_y`, `photo_zoom`, `status` saved/waiting/active/arrived/stopped, `started_on`, `arrived_on`, `created_by`. Unique: one `active` and one `waiting` per couple |
| `habits` | `id`, `couple_id`, `user_id`, `what`, `cue`, `identity`, `target` 1..7, `favour_id` null, `reminder_time` null, `counts_toward_dream`, `status` waiting/active/resting/ended, `sealed boolean` (by both), `active_from date`, `ended_on date`, `created_at` |
| `habit_offers` | `id`, `habit_id`, `from_user`, `target`, `cue`, `favour_id`, `note`, `status` open/accepted/answered/withdrawn/expired, `sent_at`. Unique: one `open` per habit |
| `dream_offers` | `id`, `dream_id`, `from_user`, `name`, `steps`, picture columns, `note`, `status`, `sent_at`. Unique: one `open` per Dream |
| `weeks` | `id`, `couple_id`, `week_start`, `settle_opens_at`, `finalize_at`, `confirmed_by uuid[]`, `status` open/final, `revision int`, `good`, `dream_id`, `step_number`, `final_at`. Unique (`couple_id`, `week_start`) and no overlap within a couple (as `pacts_no_overlap`) |
| `habit_weeks` | PK (`week_id`, `habit_id`), `user_id`, `first_day`, `target`, `favour_id`, `counts_toward_dream`, `count` null, `kept` null |
| `checkins` | as today: `habit_id`, `user_id`, `local_date`, `photo_path`; unique (`habit_id`, `local_date`). Belongs to a week by its date |
| `reactions` | as today |
| `jar_entries` | `id`, `couple_id`, `week_id`, `habit_id` (set null), `favour_id`, `owed_by`, `owed_to` (both set null), `status` todo/done, `done_at`, `photo_path`, `memory`. Unique (`week_id`, `habit_id`) |
| `week_feelings` | PK (`week_id`, `user_id`), `feeling` heavy/bumpy/steady/warm/wonderful, `best_moment` |

Dropped: `seasons`, `pacts`, `commitments`, `week_results`, `rescues`, `rescue_debts`, and the old `habits`, `checkins` and `reactions`.

### API after M0

Unchanged: `createCouple`, `createInvite`, `react`. Changed: `acceptInvite`, `setSettleSchedule`, `checkIn`, `undoCheckIn`, `deleteAccount`, `finalizeDue`. Renamed: `approveFavour`, `proposeFavour`, `removeFavour`. New: `sync`, `updateMe`, `createHabit`, `updateHabit`, `endHabit`, `sendHabitOffer`, `sealHabit`, `saveDream`, `discardDream`, `sendDreamOffer`, `agreeDream`, `confirmWeek`, `answerWeek`, `markFavourDone`, `leaveCouple`. Removed: `startSeason`, `saveDraft`, `signPact`, `rescue`, `confirmSettle`, `serveForfeit`.

New error codes: `changed` 409, `not_sealed` 409, `favour_not_active` 409, `dream_exists` 409. Removed: `premium_required`, `forfeit_not_active`, `pact_locked`, `target_too_high`, `no_active_season`, `rescue_not_allowed`.

### Running the tests

```bash
npx supabase start -x studio,imgproxy,vector,logflare,realtime,postgres-meta,mailpit,supavisor
npx supabase functions serve api --env-file supabase/functions/.env   # own terminal; .env has PACT_ALLOW_CLOCK_OVERRIDE=1
cd supabase/tests && npx vitest run habits.test.ts
```

After adding a migration, run `npx supabase db reset`. `sweep.test.ts` is the only file that may call `finalizeDue`, because it touches every couple in the database: run it alone. The other files can run side by side, a few at a time.

In a cloud container behind a TLS proxy, the Edge runtime can't fetch npm packages itself. Serve the npm registry over plain HTTP on the Docker bridge and set `NPM_CONFIG_REGISTRY` in a local copy of the edge-runtime image. Don't commit any of that.

Example dates: London, settle day Sunday 18:00. Week **W1** is Mon 2027-01-04 to Sun 2027-01-10, settle-up opens `2027-01-10T18:00Z`, final at `2027-01-11T12:00Z`. **W2** starts 2027-01-11.

---

### Task 1: Remove the first plan's screens

**Files:**
- Delete in `apps/mobile`: `app/(tabs)/week.tsx`, `history.tsx`, `dream.tsx`; `app/dream/new.tsx`, `app/pact/setup.tsx`, `app/settle/[pactId].tsx`; `src/components/HabitCard.tsx`, `src/components/RescueSheet.tsx`, `src/settleText.ts`; tests `week`, `dream`, `dreamTab`, `pactSetup`, `settle`
- Create: `apps/mobile/app/(tabs)/today.tsx`
- Modify: `app/(tabs)/_layout.tsx`, `app/_layout.tsx`, `src/routing.ts`, `src/queries.ts`, `src/copy.ts`, `src/types.ts`, `src/api.ts`
- Test: `__tests__/routing.test.ts`, `rootLayout.test.tsx`, `queriesData.test.tsx`, `invalidation.test.ts`, new `__tests__/today.test.tsx`

**Interfaces:**
- Produces: `EntryState = { session: boolean; inCouple: boolean; hasPartner: boolean; pendingInvite: string | null }`; `entryRoute` returns `/(tabs)/today` for a paired user. `/onboarding/invite` stays the stop for a user without a partner until D2.

- [ ] **Step 1:** In `routing.test.ts`, replace the Dream cases with: a paired user goes to `/(tabs)/today`; a paired user on `/onboarding` is redirected there; a paired user on `/forfeits` or `/settings` stays. In `today.test.tsx`: the screen shows "Your habits will live here soon." and buttons to the favour menu and settings.
- [ ] **Step 2:** Run `cd apps/mobile && npx jest routing today`. Expected: FAIL.
- [ ] **Step 3:** Make the changes. Remove every query hook, key, row type and copy string that nothing uses after the deletions. Keep `uploadProof.ts` (D3 uses it).
- [ ] **Step 4:** Run `npx tsc --noEmit && npx jest`. Expected: no type errors, all pass. `grep -rn "useSeason\|usePact\|rescue" src app` prints nothing.
- [ ] **Step 5:** Commit `mobile: retire the first plan's game screens`.

---

### Task 2: Core rules for habits, weeks, settlement and the Dream

**Files:**
- Create: `packages/core/src/habits.ts`, `packages/core/src/dream.ts`; tests `test/habits.test.ts`, `test/dream.test.ts`
- Rewrite: `packages/core/src/settlement.ts`, `test/settlement.test.ts`
- Modify: `src/time.ts`, `test/time.test.ts`, `src/presets.ts` (`FORFEIT_PRESETS` becomes `FAVOUR_PRESETS`), `src/index.ts`
- Delete: `src/rules.ts`, `src/season.ts` and their tests

The old backend imports the deleted names, so the API doesn't boot between this commit and Task 3. Do the two back to back.

**Interfaces (produces):**

```ts
// time.ts
weeksToOpen(o: { lastWeekStart: string | null; firstActiveDay: string; today: string; settleWeekday: number }): string[]
// habits.ts
MAX_HABITS = 3; TEXT_MAX = 40; LINE_MAX = 80; REST_AFTER_DAYS = 7
validText(s: string, max?: number): boolean                 // trimmed length 1..max, default TEXT_MAX
validTarget(n: number): boolean
daysLeftInWeek(weekStart: string, firstDay: string): number // moved from rules.ts
weekTarget(target: number, weekStart: string, firstDay: string): number
checkinDateAllowed(date, weekStart, firstDay, today): boolean // moved
restsAt(sentAt: Date): Date
type Terms = { target: number; cue: string; favourId: string | null }
sameTerms(a: Terms, b: Terms): boolean
type Pace = 'done' | 'on_track' | 'tight' | 'out_of_reach'
pace(o: { target: number; count: number; daysLeft: number }): Pace
// settlement.ts
type HabitWeek = { habitId: string; userId: string; target: number; count: number; favourId: string | null; counts: boolean }
type WeekResult = {
  habits: { habitId: string; userId: string; target: number; count: number; kept: boolean }[];
  jar: { habitId: string; favourId: string; owedBy: string; owedTo: string }[];
  good: boolean;
}
settleWeek(o: { members: string[]; habits: HabitWeek[] }): WeekResult   // one or two members
// dream.ts
STEPS_MIN = 4; STEPS_MAX = 12; STEPS_DEFAULT = 8
validateDream(name: string, steps: number): 'bad_name' | 'bad_steps' | null
stepsChangeAllowed(steps: number, taken: number): boolean
earliestArrival(o: { steps: number; taken: number; currentWeekStart: string }): string
```

- [ ] **Step 1: Write the failing tests.** Settle weekday is 0 unless said.

```ts
// time
const w = (o) => weeksToOpen({ lastWeekStart: '2027-01-04', firstActiveDay: '2027-01-04', settleWeekday: 0, ...o });
expect(w({ today: '2027-01-10' })).toEqual([]);
expect(w({ today: '2027-01-11' })).toEqual(['2027-01-11']);
expect(w({ today: '2027-01-26' })).toEqual(['2027-01-11', '2027-01-18', '2027-01-25']);   // catches up
expect(w({ today: '2027-01-11', settleWeekday: 5 })).toEqual([]);                          // gap after a change to Friday
expect(w({ today: '2027-01-16', settleWeekday: 5 })).toEqual(['2027-01-16']);
expect(w({ lastWeekStart: null, firstActiveDay: '2027-01-06', today: '2027-01-06' })).toEqual(['2027-01-04']);
expect(w({ firstActiveDay: '2027-02-03', today: '2027-02-03' })).toEqual(['2027-02-01']);  // no empty weeks

// habits
expect(weekTarget(5, '2027-01-04', '2027-01-07')).toBe(4);   // sealed Thursday
expect(weekTarget(3, '2027-01-04', '2027-01-07')).toBe(3);
expect(weekTarget(7, '2027-01-04', '2027-01-10')).toBe(1);
expect(restsAt(new Date('2027-01-04T09:00:00Z'))).toEqual(new Date('2027-01-11T09:00:00Z'));
expect(pace({ target: 3, count: 3, daysLeft: 0 })).toBe('done');
expect(pace({ target: 3, count: 1, daysLeft: 3 })).toBe('on_track');
expect(pace({ target: 3, count: 1, daysLeft: 2 })).toBe('tight');
expect(pace({ target: 3, count: 1, daysLeft: 1 })).toBe('out_of_reach');
expect(sameTerms({ target: 3, cue: ' after dinner ', favourId: 'f' }, { target: 3, cue: 'after dinner', favourId: 'f' })).toBe(true);

// settlement: h(id, user, target, count, favour | null, counts)
it('two slipped habits owe two favours', () => {
  const r = settleWeek({ members: ['A', 'B'], habits: [h('a1','A',3,2,'f1',true), h('a2','A',2,0,'f2',false), h('b1','B',1,1,'f3',true)] });
  expect(r.jar).toEqual([
    { habitId: 'a1', favourId: 'f1', owedBy: 'A', owedTo: 'B' },
    { habitId: 'a2', favourId: 'f2', owedBy: 'A', owedTo: 'B' },
  ]);
  expect(r.good).toBe(false);
});
it('a slipped habit that does not count owes its favour but the week is good', ...)  // jar length 1, good true
it('extra check-ins on one habit never cover another', ...)
it('a partner with no counting habit: not good', ...)
it('a slipped habit without a favour owes nothing', ...)                             // jar [], kept false
it('one member: no jar, never good, kept is still worked out', ...)
it('two people, six slipped habits: six jar entries', ...)

// dream
expect([3, 4, 12, 13, 4.5].map((n) => validateDream('Lisbon', n))).toEqual(['bad_steps', null, null, 'bad_steps', 'bad_steps']);
expect(validateDream('x'.repeat(61), 8)).toBe('bad_name');
expect(stepsChangeAllowed(6, 5)).toBe(true);
expect(stepsChangeAllowed(5, 5)).toBe(false);
expect(earliestArrival({ steps: 8, taken: 2, currentWeekStart: '2026-12-28' })).toBe('2027-02-07');  // board D-Dream
```

Keep the existing daylight-saving and settle-time tests in `time.test.ts`, and the check-in date tests.

- [ ] **Step 2:** Run `npm test -w @pact/core`. Expected: FAIL on missing exports.
- [ ] **Step 3:** Implement the signatures above. `weeksToOpen` skips weeks that end before `firstActiveDay`, starts strictly after the last week's end, and returns only weeks whose start is on or before `today`.
- [ ] **Step 4:** Run `npm test -w @pact/core`. Expected: PASS.
- [ ] **Step 5:** Commit `core: habits, per-habit favours and Dream steps`.

---

### Task 3: New tables, and favours without a paywall

**Files:**
- Create: `supabase/migrations/0010_new_rules.sql`, `supabase/functions/api/favours.ts`, `supabase/functions/api/actions/updateMe.ts`
- Rename: `approveForfeit.ts` to `approveFavour.ts`, `proposeForfeit.ts` to `proposeFavour.ts`, `vetoForfeit.ts` to `removeFavour.ts`, `tests/forfeits.test.ts` to `favours.test.ts`; in mobile `app/forfeits.tsx` to `app/favours.tsx` with its queries, copy and test
- Delete: actions `startSeason`, `saveDraft`, `signPact`, `rescue`, `confirmSettle`, `serveForfeit`; `settle.ts`; tests `pacts`, `rescue`, `settle`, `checkins`, `account`
- Modify: `errors.ts`, `actions/index.ts`, `db.ts` (drop `isPremium`), `createCouple.ts`, `tests/helpers.ts`, `pairing.test.ts`, `rls.test.ts`

`checkIn`, `undoCheckIn`, `react`, `deleteAccount` and `finalizeDue` leave the registry here. Tasks 4, 7 and 8 put them back with new tests; port the still-valid cases from the deleted test files instead of rewriting them from memory.

**Interfaces:**
- Produces: the tables above. `approveFavour({ favourId }) → { active }`; `proposeFavour({ title }) → { favourId }`; `removeFavour({ favourId }) → {}`; `updateMe({ displayName?, reminderTime?, notify? }) → {}`. SQL `is_member(c uuid)` is true for current **and past** members (reads); `my_couple_id()` stays current only (uploads).
- Produces: `resolveFavour(c: CoupleContext, f: { id: string } | { title: string }): Promise<string>` in `favours.ts`: checks the couple and that it isn't removed, or creates a custom favour approved by the caller.

- [ ] **Step 1: Write the failing tests.** `favours.test.ts`: any couple can add a custom favour (no 402); `Pay me $20` is `400 invalid_input`; it is active only after both approve; removing takes it out of `active_favours`; another couple's favour is `404`. `rls.test.ts`: for every new table a member reads their own rows, an outsider reads none, and a direct insert is refused; feelings are visible to the partner only when both rows exist; `past_members` can read `weeks` but not upload. `pairing.test.ts`: keep all cases, reading `favours`.
- [ ] **Step 2:** Run `npx vitest run favours.test.ts rls.test.ts pairing.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Write the migration. Begin with a `do` block that raises `first-plan data found: reset or export it before 0010` if `pacts` has rows. Drop the old functions (`save_draft`, `sign_pact`, `confirm_settle`, `finalize_pact`, `check_in`, `undo_check_in`, `rescue_insert`, `open_pact_photo_paths`, `delete_account_data`, `approve_forfeit`) and tables, then create the new ones with checks, indexes and RLS as in `0002`. Rename the forfeit table, view and function.
- [ ] **Step 4:** Update the actions and helpers, run `npx supabase db reset`, then the tests from Step 2 and `npx jest` in `apps/mobile`. Expected: PASS.
- [ ] **Step 5:** Commit `api: tables for the new rules, favours open to everyone`.

---

### Task 4: Habits on your own, weeks that carry over, check-ins

**Files:**
- Create: `supabase/migrations/0011_weeks_and_habits.sql`, `functions/api/sync.ts`, `actions/createHabit.ts`, `actions/sync.ts`, `tests/habits.test.ts`
- Modify: `actions/checkIn.ts`, `actions/undoCheckIn.ts`, `actions/react.ts`, `actions/setSettleSchedule.ts`, `actions/index.ts`, `tests/helpers.ts`

**Interfaces:**
- Consumes: `weeksToOpen`, `weekTarget`, `checkinDateAllowed`, `validText`, `validTarget` (Task 2); `resolveFavour` (Task 3).
- Produces:
  - `syncCouple(c: CoupleContext): Promise<void>`: brings the couple up to `c.now`. Called first by every action that reads or writes habits, weeks, Dreams or the schedule. Here it only opens weeks.
  - `createHabit({ what, cue, identity, target, favour?: { id } | { title }, reminderTime?, countsTowardDream? }) → { habitId, offerId: string | null, status: 'active' | 'waiting' }`
  - `checkIn({ habitId, localDate?, photoPath? }) → { checkinId, count, target }`, `undoCheckIn({ checkinId }) → { count }`, `sync({}) → {}`
  - SQL `open_week(p_couple, p_week_start, p_opens, p_finalize) returns uuid`: inserts the week once, with a `habit_weeks` row for each `active` habit with `active_from <= week end`. Skips the week when there are none.
  - SQL `start_habit(p_habit, p_today)`: sets `status = 'active'` and `active_from`, and joins the open week that contains `p_today`, if there is one.
  - SQL `week_deadline(p_week) returns timestamptz`: `finalize_at` with two members, `settle_opens_at` with one.
  - Test helpers `makeSolo()`, `makeHabit(user, over?, at?)`.

- [ ] **Step 1: Write the failing tests** in `habits.test.ts`:

| Test | Expected |
| --- | --- |
| On your own, create on Wed 01-06 with target 7 | `active`; W1 row has `target` 5, `first_day` 01-06, no favour, `counts_toward_dream` false |
| On your own with a favour | 400 `invalid_input` |
| In a couple without a favour | 400 `invalid_input` |
| In a couple with a favour | `waiting`, one open offer from the owner, no `habit_weeks` row |
| Fourth habit; two creates at once with two habits already | 400 `limit_exceeded`; exactly one of the two succeeds |
| **Carries over:** `sync` on 01-11 | W2 opens with the same habit at its full target 7; `sync` twice adds nothing |
| `sync` twice at the same moment | one W2 row |
| Check-in before `first_day`, or in the future | 400 `date_out_of_range` |
| Check-in on a waiting habit | 409 `not_sealed` |
| **Two weeks open** (couple, now 01-11 09:00): check in for 01-10 and 01-11 | both 200; W1 count 1, W2 count 1 |
| On your own after Sunday 18:00, or a couple after 01-11 12:00, for a W1 date | 409 `week_finalized`; undo too |
| Schedule changed from Sunday to Friday on 01-06 | W1 keeps its times; next week starts 01-16; a check-in on 01-12 is `date_out_of_range` |

Port from the old `checkins.test.ts`: same day twice, simultaneous taps, adding a photo to a duplicate, partner's habit 403, other couple's habit 404, foreign photo path 400, undo deletes the photo, and the `react` cases.

- [ ] **Step 2:** Run `npx vitest run habits.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. `check_in` and `undo_check_in` take the couple and week locks, require the week to be open and before `week_deadline`, and raise `weeks.revision` by 1. `habit_weeks.target` is `least(target, week_end - first_day + 1)`, the same rule as `weekTarget`.
- [ ] **Step 4:** Run `npx supabase db reset`, then `npx vitest run habits.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `api: habits that carry over and check-ins by week`.

---

### Task 5: Sealing, suggesting, resting and changing

**Files:**
- Create: `supabase/migrations/0012_offers.sql`, `actions/sendHabitOffer.ts`, `actions/sealHabit.ts`, `actions/updateHabit.ts`, `actions/endHabit.ts`, `tests/offers.test.ts`
- Modify: `sync.ts`, `actions/removeFavour.ts`, `actions/index.ts`, `tests/helpers.ts`

**Interfaces:**
- Consumes: `start_habit`, `syncCouple` (Task 4); `sameTerms`, `restsAt` (Task 2).
- Produces:
  - `sendHabitOffer({ habitId, seenOfferId: string | null, target, cue, favour, note? }) → { status: 'sent' | 'sealed', offerId }`. `seenOfferId` is the open offer the caller saw, or null if there was none; otherwise `409 changed`.
  - `sealHabit({ habitId, offerId }) → { status: 'active' }`
  - `updateHabit({ habitId, what?, cue?, identity?, reminderTime?, countsTowardDream? }) → {}` (owner only)
  - `endHabit({ habitId }) → {}` (owner only)
  - SQL `rest_habits(p_couple, p_now)`, called by `syncCouple` before it opens weeks.
  - Test helper `makeSealedHabit(owner, partner, over?, at?)`.

What accepting an offer does, by the habit's state:

| Habit | On seal |
| --- | --- |
| `waiting` | Values copied, `sealed = true`, `start_habit`: this week at the lowered target, with its favour |
| `active`, not sealed (started alone) | Values copied, `sealed = true`. This week's snapshot keeps its target and has no favour. The Dream switch applies to this week |
| `active`, sealed | Values copied. This week's snapshot stays as it was |

Sealing also adds both partners to the favour's `approved_by`. A removed favour gives `409 favour_not_active`.

- [ ] **Step 1: Write the failing tests** in `offers.test.ts`:

| Test | Expected |
| --- | --- |
| Partner seals on Thu 01-07 with target 5 | `active`, W1 target 4, favour set, favour now in `active_favours` |
| Owner tries to seal their own offer | 403 `not_your_habit` |
| Partner suggests target 3 and a line; owner sends the same values back | the first call is `sent`; the second is `sealed` and the habit starts at once |
| Owner keeps one of their own values | `sent`, still `waiting`; the partner can seal it or suggest again |
| Partner sends the offer back unchanged | `sealed` |
| Line of 81 characters | 400 `invalid_input` |
| **Owner changes the wording, partner seals the old offer id** | 409 `changed`; habit still `waiting` |
| Partner seals while the owner withdraws, at the same moment | one wins; never an active habit without two seals |
| Sent 01-04 09:00: `sync` at 01-11 08:59, then 09:00 | still `waiting`, then `resting` |
| A suggestion on 01-08 starts the 7 days again | `waiting` on 01-14, `resting` on 01-15 at the same time of day |
| Resting habit: owner sends again; partner tries to | `waiting`; 403 |
| Resting doesn't use one of the 3 places, and sending again with 3 others | 400 `limit_exceeded` |
| Change target 3 to 5 on a sealed habit, sealed Wed | W1 row stays 3, W2 row is 5 |
| The same change without an answer for 30 days | habit still `active` at 3, offer still `open` |
| **Started alone, partner joined, no answer for 8 days** | `active`, check-ins work, no favour, doesn't count |
| That habit sealed Wed with target 7 instead of 3 | W1 target 3 and no favour; W2 target 7 with its favour; earlier check-ins stay |
| Partner sends an offer on a habit started alone that they were never asked about | 403 `not_your_habit` |
| On your own, `sendHabitOffer` with a new target and no favour | `sealed`; from the next week |
| Sealed Sun 01-10 at 19:00 (settle-up open); at 19:00 after both confirmed | W1 row with target 1; no W1 row, first row in W2 |
| Dream switch on, then off, on Wed | W1 counts after on; still counts after off; W2 doesn't |
| End an active habit | stays in W1 and takes check-ins; not in W2; a new habit can be made |
| End a waiting or resting habit | row deleted |
| Remove a favour in use | W1 keeps it, W2 row has none; sealing an open offer with it is `favour_not_active` |

The "both confirmed" half needs `confirmWeek`. Set the week to `final` directly here.

- [ ] **Step 2:** Run `npx vitest run offers.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `send_habit_offer`, `seal_habit`, `update_habit`, `end_habit` and `rest_habits`, each under the couple lock. When the owner edits wording while their own offer is open, replace that offer with a new id and the same `sent_at`.
- [ ] **Step 4:** Run `npx supabase db reset`, then `npx vitest run offers.test.ts habits.test.ts favours.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `api: seal, suggest, rest and change habits`.

---

### Task 6: Agreeing on a Dream

**Files:**
- Create: `supabase/migrations/0013_dreams.sql`, `actions/saveDream.ts`, `actions/discardDream.ts`, `actions/sendDreamOffer.ts`, `actions/agreeDream.ts`, `tests/dreams.test.ts`
- Modify: `schemas.ts` (`pictureSchema`), `actions/index.ts`, `tests/helpers.ts`

**Interfaces:**
- Consumes: `validateDream`, `stepsChangeAllowed` (Task 2); `photoPathAllowed` (existing, in `checkIn.ts`).
- Produces:
  - `Picture = { kind: 'postcard'; postcard: string } | { kind: 'photo'; path: string; x: number; y: number; zoom: number }`. `postcard` matches `^[a-z0-9-]{1,40}$`; `x` and `y` are 0..1; `zoom` is 1..4.
  - `saveDream({ dreamId?, name?, picture?, steps? }) → { dreamId }`: creates a saved Dream or edits one. On an active Dream only name and picture; `steps` there is `400 invalid_input`.
  - `sendDreamOffer({ dreamId, seenOfferId, name, picture, steps, note? }) → { status: 'sent' | 'agreed', offerId }`. On an active Dream only `steps` is used.
  - `agreeDream({ dreamId, offerId }) → { status: 'active' }`; `discardDream({ dreamId }) → {}` for saved or waiting.
  - SQL `steps_taken(p_dream) returns int`: final weeks with that `dream_id` and a `step_number`. Test helper `makeDream(a, b, over?, at?)`.

- [ ] **Step 1: Write the failing tests** in `dreams.test.ts`:

| Test | Expected |
| --- | --- |
| Default steps; 3 and 13 | 8; 400 `invalid_input` |
| On your own: save, then send | 200 `saved`; 409 `partner_missing` |
| Partner agrees on 01-06 | `active`, `started_on` 01-06 |
| Partner suggests 6 steps; sender returns the same; sender returns a mix | `sent`; `agreed`; `sent` and still `waiting` |
| Agreeing to an old offer id; agreeing to your own | 409 `changed`; 403 `not_your_habit` |
| No answer for 60 days | still `waiting`; either partner can send a new offer |
| Second Dream while one is active: save; send | 200; 409 `dream_exists` |
| Active Dream: rename | applies at once, no offer |
| Active Dream with 5 steps taken: suggest 5; suggest 6 | 400; `sent`, and 6 only after the partner agrees |
| A sixth step is taken after "6" was sent, then the partner agrees | 400 `invalid_input`; steps unchanged |
| Photo in the other partner's folder as a new picture; the existing picture sent back unchanged | 400; 200 |

- [ ] **Step 2:** Run `npx vitest run dreams.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. `agree_dream` checks the number of steps again under the lock.
- [ ] **Step 4:** Run `npx supabase db reset`, then `npx vitest run dreams.test.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `api: agree on a Dream with 4 to 12 steps`.

---

### Task 7: Settle-up, steps, the Jar and feelings

**Files:**
- Create: `supabase/migrations/0014_settle.sql`, `functions/api/settle.ts`, `actions/confirmWeek.ts`, `actions/answerWeek.ts`, `actions/markFavourDone.ts`, `tests/settle.test.ts`, `tests/sweep.test.ts`
- Modify: `sync.ts`, `actions/finalizeDue.ts`, `actions/index.ts`

**Interfaces:**
- Consumes: `settleWeek` (Task 2), `steps_taken` (Task 6), `week_deadline` (Task 4).
- Produces:
  - `finalizeWeek(weekId: string, now: Date): Promise<void>`: loads the snapshot and `revision`, runs `settleWeek`, calls `finalize_week`; on `stale` recomputes, up to 3 times.
  - SQL `finalize_week(p_week, p_now, p_revision, p_payload) returns text`: `ok`, `already` or `stale`. In one transaction it writes counts and kept, jar entries, `good`, and the step.
  - `confirmWeek({ weekId }) → { final: boolean; result: WeekResult & { step: { dreamId: string; number: number; arrived: boolean } | null } }`
  - `answerWeek({ weekId, feeling, bestMoment? }) → {}`; `markFavourDone({ entryId, photoPath?, memory? }) → {}`
  - `syncCouple` order is now: rest habits, open missing weeks, finalise every week past its deadline, oldest first.

The step, inside `finalize_week`: if `good` and the couple has an `active` Dream with `started_on <= week end`, then `step_number = steps_taken + 1`. When that equals `steps`, the Dream becomes `arrived` with `arrived_on` = week end.

- [ ] **Step 1: Write the failing tests.** `settle.test.ts`:

| Test | Expected |
| --- | --- |
| Confirm before 01-10 18:00; on your own | 409 `settle_not_open`; 409 `partner_missing` |
| One confirms, then the other | `final: false` with a preview; then `final: true`; results equal `settleWeek` |
| **Two of A's habits slip** | two jar entries with their own favours, `owed_by` A, `owed_to` B |
| **Both keep every counting habit; a non-counting one slips** | step 1 and one jar entry |
| **A slower week after two steps** | `good` false, still 2 steps, Dream still `active` |
| 20 slower weeks in a row | Dream still `active` |
| B has no counting habit | no step |
| Dream agreed Mon 01-11 09:00 while W1 is open; W1 is good | no step for W1 |
| Last of 4 steps | `arrived`, `arrived_on` = that Sunday; a saved Dream can now be sent |
| Both confirm at the same moment | one settlement, one step, no duplicate jar entries |
| A check-in lands between the snapshot and `finalize_week` | `stale`, and the final count includes it |
| Nobody confirms: `sync` at 01-11 11:59, then 12:00 | open; final |
| On your own: `sync` at 01-10 18:00 | final, no jar entries, not good |
| Partner joined during W1, habits still unsealed | W1 is final with no favours |
| **Nobody opened the app until 01-26** | W1, W2 and W3 final in order, W4 open; `sync` again changes nothing |
| Mark done as the one who owes; as the receiver, twice, with a memory the second time | 403; 200, same `done_at`, memory saved |
| Memory of 81 characters | 400 |
| Feeling before settle-up; "wonderful" from A only | 409 `settle_not_open`; B reads no row for A until B answers |
| Changing a feeling after both answered | 409 `week_finalized` |

`sweep.test.ts` (calls `finalizeDue`): settles an overdue couple and opens its next week; closes a solo week at the settle time; rests an unanswered habit; a second run changes nothing; one couple that errors doesn't stop the others; only the service key may call it.

- [ ] **Step 2:** Run `npx vitest run settle.test.ts`, then `npx vitest run sweep.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. `finalizeDue` pages through couples with `ended_at is null` and calls `syncCouple` for each, 10 at a time, returning `{ checked, failed }`. The hourly cron job in `0007` keeps calling it; it needs no change.
- [ ] **Step 4:** Run `npx supabase db reset`, then both files, one after the other. Expected: PASS.
- [ ] **Step 5:** Commit `api: settle-up with one favour per habit and Dream steps`.

---

### Task 8: Joining with habits, leaving, deleting

**Files:**
- Create: `supabase/migrations/0015_leave_and_join.sql`, `actions/leaveCouple.ts`, `tests/leave.test.ts`
- Modify: `actions/acceptInvite.ts`, `actions/deleteAccount.ts`, `actions/index.ts`, `tests/pairing.test.ts`

**Interfaces:**
- Consumes: `start_habit` (Task 4), `syncCouple`.
- Produces:
  - SQL `leave_couple(p_user, p_now, p_today) returns uuid`: the staying partner's new couple, or null. API `leaveCouple({}) → {}`.
  - SQL `join_couple(p_user, p_name, p_code, p_now, p_today) returns text`: claims the invite and moves the member in one transaction. Returns `ok` or an existing error code.

`leave_couple`, in order: open weeks become final with no favours and no step; open offers are withdrawn; waiting and resting habits are deleted and active ones end today; an active Dream becomes `stopped`; unused invites go; both people move to `past_members`; `ended_at` is set. The staying partner then gets a new couple with the same timezone, schedule and favour menu (their own approvals only), and copies of their active habits, unsealed and without favours, starting today.

`join_couple`, for someone who was on their own: their active habits and check-ins move to the inviter's couple with the same ids, unsealed, and join its current week. Saved Dreams and custom favours move too. Their old couple becomes an archive if it has final weeks, otherwise it is deleted.

- [ ] **Step 1: Write the failing tests** in `leave.test.ts`:

| Test | Expected |
| --- | --- |
| Leave during W1 with habits slipping | no jar entries for W1; Dream `stopped` |
| Both read the old couple's weeks, habits and Done jar afterwards | 200 with rows; neither can check in or upload there |
| The staying partner | new couple of one; same habits by name, `active`, no favour; can invite and check in |
| The leaving partner | in no couple; can create or join one |
| A new partner joins the staying one | reads nothing from the archived couple |
| Leave while on your own | 409 `partner_missing` |
| Both leave at the same moment | one archive; the later call is 409 `partner_missing` or 403 `not_in_couple`, no error 500 |
| **Both started alone; B joins A** | both people's habits are `active` in A's couple; B's check-ins this week still count; B's check-in total is unchanged |
| The join fails (couple full) | B still has their couple, habits and check-ins; the invite isn't used up |
| Delete account in a couple | same as leaving; the deleted person's habits, check-ins, feelings and photos are gone; the partner's own remain; a Done jar entry stays with `owed_by` null |
| A Dream picture that the deleted person uploaded | becomes postcard `lisbon` |
| The last person of an archive deletes their account | archive deleted |
| Delete again after a partial failure | 200 |

Keep every case in `pairing.test.ts` passing.

- [ ] **Step 2:** Run `npx vitest run leave.test.ts pairing.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. `deleteAccount` removes the person's photos in every couple they belong or belonged to, then calls `leave_couple` if they have a partner, then deletes the auth user. A trigger on `members` and `past_members` deletes a couple nobody belongs to any more.
- [ ] **Step 4:** Run `npx supabase db reset`, then the two files. Expected: PASS.
- [ ] **Step 5:** Commit `api: leave with history, join with habits`.

---

### Task 9: App contract, demo, docs and the full check

**Files:**
- Modify: `apps/mobile/src/api.ts`, `src/types.ts`, `src/queries.ts` (`invalidates`), `src/copy.ts`, `__tests__/api.test.ts`, `__tests__/invalidation.test.ts`; `scripts/demo-seed.ts`, `docs/demo.md`, `product_plan.md`, `PROJECT_STRUCTURE.md`

**Interfaces:**
- Produces: `ActionName`, `ErrorCode` and row types that match "API after M0" and the data model, for D2 onwards.

- [ ] **Step 1: Write the failing tests.** `invalidation.test.ts`: `ActionName` in the app equals the keys of `actions` in `supabase/functions/api/actions/index.ts` (read the file as text), and every action has an `invalidates` entry. `api.test.ts`: every server `ErrorCode` has an English message in `copy.errors`, and none contains a banned word.
- [ ] **Step 2:** Run `npx jest invalidation api`. Expected: FAIL. Update the files; expected: PASS.
- [ ] **Step 3:** Update `demo-seed.ts`: Alex and Sam, two sealed habits each with their own favours, an agreed 8-step Dream "Lisbon", one good final week (step 1), and the current week with a few check-ins. Run it twice; expected: "Demo couple ready." both times.
- [ ] **Step 4:** In `PROJECT_STRUCTURE.md`, remove the M0 marks and check the tree against the folders. In `product_plan.md`, update the "Today" column in 9.1 and add decisions 4 to 9 of this plan to section 3.2. Update `docs/demo.md` to say the game screens come with D3 and D4.
- [ ] **Step 5: Full check.** Run core tests, mobile `tsc` and jest, `npx supabase db reset`, then all API files except `sweep`, then `sweep` alone. Expected: everything passes. Run `grep -rniE "forfeit|season|\bstamps?\b|rescue|premium" packages/core/src supabase/functions apps/mobile/src apps/mobile/app`; expected: nothing.
- [ ] **Step 6:** Commit `m0: app contract, demo and docs for the new rules`, and push the working branch.

---

## M0 is done when

| Condition | Proven by |
| --- | --- |
| Steps | Task 2 `dream`; Task 7: step, slower week, 20 slower weeks, arrival |
| One favour per habit | Task 2 `settlement`; Task 7: two slipped habits, a non-counting habit |
| Sealing | Task 5, all of `offers.test.ts` |
| Habits that carry over | Task 4: carries over; Task 5: change from the next week; Task 7: nobody opened the app |
| `feat/core-loop` merged | Already merged into the working branch. It reaches `main` when the user asks for a pull request |

**Not in M0:** sending notifications (M4; only settings are stored), the new screens, choosing which postcards exist (D2), and showing an archived couple's history in the app (M5).
