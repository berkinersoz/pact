# Pact MVP, Plan 1 of 2: Core Weekly Loop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a working two-person app where a couple pairs by invite, sets a weekly pact (habits, targets, forfeits), checks in during the week, rescues each other, settles up on the day and time they chose, and earns stamps toward an 8-week Dream.

**Architecture:** All game rules live in a dependency-free TypeScript package (`packages/core`) that is unit-tested in isolation. A Supabase backend stores state in Postgres; clients read through Row Level Security and every write goes through one Edge Function (`api`) that validates with `packages/core` and writes with the service role. An Expo Router app reads with supabase-js + TanStack Query and writes through a typed `api()` client.

**Tech Stack:** TypeScript 5, Expo SDK 58 + Expo Router, Supabase (Postgres, Auth email OTP, Storage, Edge Functions on Deno, pg_cron + pg_net), `@date-fns/tz` + `date-fns` 4, zod 4, TanStack Query 5, Vitest 5 (core + API), jest-expo 58 + React Native Testing Library 14 (app). npm workspaces monorepo.

**Spec:** "AchieveTogether: market research and concept pick", sections "Recommended concept: Pact" and "MVP scope and next steps" — https://claude.ai/artifact/Jgxz5DRkCJSDPvKsFnaH9S

**Out of this plan (Plan 2):** push reminders, home-screen widget, RevenueCat paywall with 14-day trial and shared entitlement (this plan stores `couples.is_premium` and enforces limits; Plan 2 sets the flag from RevenueCat webhooks), metrics events, App Store / Play release.

## Global Constraints

- Language: English only (US/UK launch). No Turkish strings yet; keep all copy in `apps/mobile/src/copy.ts` so localisation is one file later.
- Forfeits are favours, never money, never punishment. The words "gamble", "bet money", "wager", "$" never appear in app copy or presets. (Tagline "Bet on each other" is allowed.)
- Every forfeit must be approved by both partners before it can be chosen; either partner can veto any item at any time.
- Habits: 1 to 3 per partner per week (free tier: exactly 1). Weekly target per habit: integer 1 to 7.
- Each couple chooses its own settle-up day and time (`couples.settle_weekday` 0..6 with 0 = Sunday, `couples.settle_time` `HH:MM` on a 15-minute step; default Sunday 18:00). A pact week is the 7 local dates ending on the settle day, in the couple's IANA timezone (`couples.timezone`). Settle-up opens at the settle time on the settle day; the week auto-finalises 18 hours later if both partners have not confirmed.
- Either partner can change the schedule. A change applies only to pacts created afterwards: each pact stores its own `week_start`, `settle_opens_at` and `finalize_at` when it is created, and a new pact's 7 dates may never overlap an existing pact's (a gap of a few days with no pact is fine).
- Dream season = 8 consecutive weeks. A week earns a stamp only when both partners hit every target (a rescued week earns no stamp). `stamps_needed` defaults to 6, allowed 4 to 8.
- Free tier: 1 habit each, preset forfeits only (no custom), one active Dream. Premium (`is_premium = true`): 3 habits each, custom forfeits.
- Exactly two members per couple. A user belongs to at most one couple.
- No secrets in the repo: Supabase keys come from `.env` (gitignored) and `EXPO_PUBLIC_*` variables.
- Account deletion must exist in the app (App Store requirement for apps with sign-up).

## Review Focus

1. **Partners in different time zones, and DST weeks.** All week maths uses the couple timezone; a DST-change week still has 7 local dates and the settle time stays at the chosen wall-clock time. Test in Task 1.
2. **Pact signed mid-week.** A target larger than the days left in the week (from the activation date to the settle day) is rejected, and check-ins dated before activation are rejected. Tests in Tasks 2 and 9.
3. **Double taps and simultaneous actions.** A second check-in for the same habit and local date returns the existing one instead of erroring or double-counting; both partners confirming settle-up at the same moment finalises once. Tests in Tasks 9 and 11.
4. **Invite misuse.** Expired, already-used and own invite codes are rejected with distinct errors; a third person cannot join a full couple; a solo user cannot sign a pact. Tests in Tasks 6 and 8.
5. **Settle schedule changed mid-week.** The current pact keeps its stored settle time and deadline; the next pact is always a full 7-day week ending on the new settle day, starting after the current pact ends (a few days without a pact is fine). Tests in Tasks 2 and 6.
6. **Network failure on a check-in.** The app never shows a tick the server did not store: on failure the button returns to its unchecked state with "Couldn't save. Tap to retry." Test in Task 16.

---

## File Structure

```
package.json                      npm workspaces: packages/*, apps/*, supabase/tests
packages/core/src/
  time.ts                         week/local-date/deadline maths
  rules.ts                        limits and pact-draft validation
  settlement.ts                   computeWeekResults
  season.ts                       season week index and outcome
  presets.ts                      FORFEIT_PRESETS (30 items)
  index.ts                        re-exports
packages/core/test/*.test.ts
supabase/migrations/
  0001_schema.sql                 tables, enums, constraints
  0002_rls.sql                    read policies, storage bucket + policies
  0003_cron.sql                   hourly finalize-due job
supabase/functions/api/
  index.ts                        auth, zod parse, action router, error mapping
  errors.ts                       ApiError + codes
  db.ts                           service-role client, loadContext(userId)
  actions/<name>.ts               one file per action
supabase/tests/                   Vitest integration tests against `supabase start`
  helpers.ts                      makeUser(), makeCouple(), callApi()
apps/mobile/
  app/                            Expo Router screens
  src/api.ts                      typed api() client
  src/queries.ts                  TanStack Query hooks
  src/copy.ts                     all user-facing strings
  src/supabase.ts                 client
  __tests__/                      RNTL tests
```

**Shared API contract.** Every action is `POST /functions/v1/api` with body `{ action: ActionName, ...params }` and the user's JWT. Success: `200 { ok: true, data }`. Failure: `4xx { ok: false, code: ErrorCode, message }`. `ErrorCode` (in `supabase/functions/api/errors.ts`, mirrored in `apps/mobile/src/api.ts`):
`unauthenticated | invalid_input | not_in_couple | already_in_couple | couple_full | invite_expired | invite_used | own_invite | not_found | premium_required | limit_exceeded | forfeit_not_active | pact_locked | partner_missing | target_too_high | date_out_of_range | week_finalized | not_your_habit | rescue_not_allowed | settle_not_open`.

---

### Task 1: Monorepo scaffold and week/time maths

**Files:**
- Create: `package.json`, `tsconfig.base.json`, `.gitignore`, `packages/core/package.json`, `packages/core/vitest.config.ts`
- Create: `packages/core/src/time.ts`, `packages/core/src/index.ts`
- Test: `packages/core/test/time.test.ts`

**Interfaces:**
- Produces (all dates are ISO `YYYY-MM-DD` strings, instants are `Date`):
  - `type SettleSchedule = { weekday: number /* 0=Sun..6=Sat */; time: string /* 'HH:MM' */ }`
  - `DEFAULT_SCHEDULE: SettleSchedule = { weekday: 0, time: '18:00' }`, `FINALIZE_AFTER_HOURS = 18`
  - `validateSchedule(s: SettleSchedule): boolean` — integer weekday 0..6, time `HH:MM` 00:00..23:45 on a 15-minute step
  - `localDate(instant: Date, tz: string): string`
  - `weekStartFor(localDate: string, settleWeekday: number): string` — the week is the 7 dates ending on the first settle weekday on or after `localDate`; returns its first date
  - `weekEnd(weekStart: string): string` — `weekStart` + 6 days
  - `weekDates(weekStart: string): string[]` — the 7 dates
  - `settleOpensAt(weekStart: string, tz: string, settleTime: string): Date` — `weekEnd` at `settleTime` local
  - `finalizeDeadline(weekStart: string, tz: string, settleTime: string): Date` — `settleOpensAt` + 18 h
  - `addWeeks(weekStart: string, n: number): string`

- [ ] **Step 1: Scaffold.** Root `package.json` with workspaces `["packages/*", "apps/*", "supabase/tests"]`, `.gitignore` with `node_modules`, `.env`, `.expo`, `supabase/.temp`. Core package is named `@pact/core` (main `src/index.ts`), depends on `date-fns@^4` and `@date-fns/tz@^1`; dev-depends on `vitest@^5`. Run `git init` and `npm install`.

- [ ] **Step 2: Write the failing tests**

```ts
// packages/core/test/time.test.ts
import { localDate, weekStartFor, weekEnd, weekDates, settleOpensAt, finalizeDeadline, addWeeks, validateSchedule } from '../src/time';

test('local date follows the couple timezone, not UTC', () => {
  const instant = new Date('2027-01-04T03:30:00Z'); // Sun 3 Jan 22:30 in New York
  expect(localDate(instant, 'America/New_York')).toBe('2027-01-03');
  expect(localDate(instant, 'Europe/Istanbul')).toBe('2027-01-04');
});
test('week is the 7 days ending on the settle day', () => {
  expect(weekStartFor('2027-01-03', 0)).toBe('2026-12-28'); // Sun settle: Mon..Sun
  expect(weekStartFor('2027-01-04', 0)).toBe('2027-01-04');
  expect(weekStartFor('2027-01-06', 5)).toBe('2027-01-02'); // Wed, Fri settle: Sat 2 .. Fri 8
  expect(weekStartFor('2027-01-08', 5)).toBe('2027-01-02'); // settle day itself ends the week
  expect(weekEnd('2027-01-02')).toBe('2027-01-08');
});
test('schedule validation', () => {
  expect(validateSchedule({ weekday: 5, time: '20:30' })).toBe(true);
  expect(validateSchedule({ weekday: 7, time: '20:30' })).toBe(false);
  expect(validateSchedule({ weekday: 5, time: '20:10' })).toBe(false);
  expect(validateSchedule({ weekday: 5, time: '24:00' })).toBe(false);
});
test('DST week still has 7 local dates', () => {
  expect(weekDates('2027-03-08')).toEqual(['2027-03-08','2027-03-09','2027-03-10','2027-03-11','2027-03-12','2027-03-13','2027-03-14']);
});
test('settle opens at the chosen local time and finalizes 18 h later, across DST', () => {
  expect(settleOpensAt('2027-03-08', 'America/New_York', '18:00').toISOString()).toBe('2027-03-14T22:00:00.000Z'); // EDT
  expect(finalizeDeadline('2027-03-08', 'America/New_York', '18:00').toISOString()).toBe('2027-03-15T16:00:00.000Z');
  expect(settleOpensAt('2027-01-02', 'Europe/London', '20:30').toISOString()).toBe('2027-01-08T20:30:00.000Z'); // Fri
});
test('addWeeks', () => { expect(addWeeks('2026-12-28', 2)).toBe('2027-01-11'); });
```

- [ ] **Step 3: Run to verify failure.** `npm test -w packages/core` → FAIL, cannot resolve `../src/time`.

- [ ] **Step 4: Implement `packages/core/src/time.ts`** using `TZDate` from `@date-fns/tz` for local wall-clock construction and plain date-string arithmetic (via `date-fns` `parseISO`/`addDays`/`format` on UTC-noon dates) for date-only maths, so DST never shifts a date. Re-export from `index.ts`.

- [ ] **Step 5: Run to verify pass.** `npm test -w packages/core` → 6 passed.

- [ ] **Step 6: Commit.** `git add -A && git commit -m "core: monorepo scaffold and week time maths"`

---

### Task 2: Pact rules and limits

**Files:**
- Create: `packages/core/src/rules.ts`
- Test: `packages/core/test/rules.test.ts`

**Interfaces:**
- Consumes: `weekStartFor`, `weekEnd`, `weekDates`, `addWeeks` (Task 1)
- Produces:
  - `type HabitDraft = { title: string; targetPerWeek: number }`
  - `type DraftError = 'too_few_habits' | 'limit_exceeded' | 'bad_title' | 'bad_target' | 'target_too_high'`
  - `maxHabits(isPremium: boolean): 1 | 3`
  - `daysLeftInWeek(weekStart: string, activationDate: string): number` — activation date to `weekEnd(weekStart)` inclusive; 7 if activation is before the week
  - `validateHabits(habits: HabitDraft[], opts: { isPremium: boolean; weekStart: string; activationDate: string }): DraftError | null`
  - `setupWeekOptions(today: string, settleWeekday: number, existingWeekStarts: string[]): string[]` — week starts a pact may be created for: the week containing `today` (unless `today` is its last day) and the next week, each dropped if any of its dates overlaps an existing pact's 7 dates; if the next week overlaps, step forward a week at a time until one is overlap-free
  - `checkinDateAllowed(date: string, weekStart: string, activationDate: string, today: string): boolean`

- [ ] **Step 1: Write the failing tests**

```ts
test('free tier allows 1 habit, premium 3', () => {
  const o = { weekStart: '2027-01-04', activationDate: '2027-01-03' };
  const h = { title: 'Gym', targetPerWeek: 3 };
  expect(validateHabits([h, h], { ...o, isPremium: false })).toBe('limit_exceeded');
  expect(validateHabits([h, h, h], { ...o, isPremium: true })).toBeNull();
  expect(validateHabits([h, h, h, h], { ...o, isPremium: true })).toBe('limit_exceeded');
  expect(validateHabits([], { ...o, isPremium: true })).toBe('too_few_habits');
});
test('title is trimmed 1..40 chars, target integer 1..7', () => {
  const o = { isPremium: true, weekStart: '2027-01-04', activationDate: '2027-01-03' };
  expect(validateHabits([{ title: '   ', targetPerWeek: 1 }], o)).toBe('bad_title');
  expect(validateHabits([{ title: 'x'.repeat(41), targetPerWeek: 1 }], o)).toBe('bad_title');
  expect(validateHabits([{ title: 'Read', targetPerWeek: 0 }], o)).toBe('bad_target');
  expect(validateHabits([{ title: 'Read', targetPerWeek: 2.5 }], o)).toBe('bad_target');
  expect(validateHabits([{ title: 'Read', targetPerWeek: 8 }], o)).toBe('bad_target');
});
test('mid-week activation caps the target at days left', () => {
  expect(daysLeftInWeek('2027-01-04', '2027-01-07')).toBe(4); // Thu..Sun
  const o = { isPremium: false, weekStart: '2027-01-04', activationDate: '2027-01-07' };
  expect(validateHabits([{ title: 'Gym', targetPerWeek: 5 }], o)).toBe('target_too_high');
  expect(validateHabits([{ title: 'Gym', targetPerWeek: 4 }], o)).toBeNull();
});
test('setup week options: settle day offers next week; midweek offers current (if free) and next', () => {
  expect(setupWeekOptions('2027-01-03', 0, [])).toEqual(['2027-01-04']);
  expect(setupWeekOptions('2027-01-06', 0, [])).toEqual(['2027-01-04', '2027-01-11']);
  expect(setupWeekOptions('2027-01-06', 0, ['2027-01-04'])).toEqual(['2027-01-11']);
  expect(setupWeekOptions('2027-01-08', 5, [])).toEqual(['2027-01-09']); // Friday settle
});
test('schedule change never overlaps the existing pact', () => {
  // Pact Mon 4 .. Sun 10 exists; couple switches to Friday settle on Wed 6.
  // Next Friday-ending week (Sat 9 .. Fri 15) overlaps, so the one after is offered.
  expect(setupWeekOptions('2027-01-06', 5, ['2027-01-04'])).toEqual(['2027-01-16']);
});
test('check-in date must be inside the week, on/after activation, not in the future', () => {
  expect(checkinDateAllowed('2027-01-06', '2027-01-04', '2027-01-05', '2027-01-07')).toBe(true);
  expect(checkinDateAllowed('2027-01-04', '2027-01-04', '2027-01-05', '2027-01-07')).toBe(false);
  expect(checkinDateAllowed('2027-01-08', '2027-01-04', '2027-01-03', '2027-01-07')).toBe(false);
  expect(checkinDateAllowed('2027-01-11', '2027-01-04', '2027-01-03', '2027-01-11')).toBe(false);
});
```

- [ ] **Step 2: Run to verify failure.** `npm test -w packages/core -- rules` → FAIL.
- [ ] **Step 3: Implement `packages/core/src/rules.ts`.** Check order in `validateHabits`: count (`too_few_habits`, `limit_exceeded`), then per habit `bad_title`, `bad_target`, `target_too_high`.
- [ ] **Step 4: Run to verify pass.** `npm test -w packages/core` → all passed.
- [ ] **Step 5: Commit.** `git commit -am "core: pact rules and tier limits"` (add new files first).

---

### Task 3: Week settlement

**Files:**
- Create: `packages/core/src/settlement.ts`
- Test: `packages/core/test/settlement.test.ts`

**Interfaces:**
- Produces:
```ts
type HabitTally = { target: number; count: number };
type SettlementInput = {
  members: [string, string];
  habits: Record<string, HabitTally[]>;          // by userId
  forfeitItemId: Record<string, string>;          // by userId
  rescues: { id: string; rescuerId: string; rescuedId: string }[];
  openDebts: { id: string; owedBy: string; owedTo: string }[];
};
type Outcome = 'delivered' | 'rescued' | 'owes';
type SettlementResult = {
  results: Record<string, { outcome: Outcome; forfeitItemId: string | null }>; // null unless 'owes'
  rescueOutcomes: Record<string, 'applied' | 'unneeded' | 'void'>;
  debtsCreated: { owedBy: string; owedTo: string; rescueId: string }[];
  debtsRepaid: { debtId: string; rescueId: string }[];
  stamp: boolean;
};
function computeWeekResults(input: SettlementInput): SettlementResult;
```

Algorithm (not determined by the signature):
1. `delivered[u]` = every habit of `u` has `count >= target`.
2. For each rescue: rescued delivered → `unneeded`; rescuer not delivered → `void`; else `applied` and rescued's outcome becomes `rescued`. For an applied rescue, if an open debt exists with `owedBy = rescuerId, owedTo = rescuedId` (oldest first), it is repaid; otherwise a debt `owedBy = rescuedId, owedTo = rescuerId` is created.
3. Anyone neither delivered nor rescued → `owes` with their forfeit.
4. `stamp` = both delivered.

- [ ] **Step 1: Write the failing tests** (names and assertions):
  - `both deliver → stamp, no forfeits`: both `delivered`, `stamp: true`.
  - `one misses → owes own forfeit`: A `{target:3,count:2}` → A `owes` with `forfeitItemId` A's item, B `delivered`, `stamp: false`.
  - `a habit over target does not cover another under target`: A habits `[{3,5},{2,1}]` → `owes`.
  - `rescue cancels the forfeit and creates a debt`: A misses, B delivers, rescue B→A → A `rescued`, `forfeitItemId: null`, `rescueOutcomes[r1] = 'applied'`, `debtsCreated = [{owedBy:A, owedTo:B, rescueId:r1}]`, `stamp: false`.
  - `rescue of someone who delivered anyway is unneeded`: no debt.
  - `rescuer who missed cannot rescue`: both miss, rescues B→A and A→B → both `void`, both `owe`.
  - `rescue repays an existing debt instead of creating one`: openDebts `[{id:d1, owedBy:B, owedTo:A}]`, A misses, B rescues A → `debtsRepaid = [{debtId:d1, rescueId:r1}]`, `debtsCreated = []`.
- [ ] **Step 2: Run to verify failure.** `npm test -w packages/core -- settlement` → FAIL.
- [ ] **Step 3: Implement `computeWeekResults`** in `settlement.ts`; pure, no clock.
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"core: week settlement with rescues and debts"`

---

### Task 4: Dream seasons and forfeit presets

**Files:**
- Create: `packages/core/src/season.ts`, `packages/core/src/presets.ts`
- Test: `packages/core/test/season.test.ts`, `packages/core/test/presets.test.ts`

**Interfaces:**
- Produces:
  - `SEASON_WEEKS = 8`, `DEFAULT_STAMPS_NEEDED = 6`
  - `validateDream(title: string, stampsNeeded: number): 'bad_title' | 'bad_stamps' | null` — title trimmed 1..60, stamps integer 4..8
  - `seasonWeekIndex(firstWeekStart: string, weekStart: string): number` — 1-based; may exceed 8
  - `seasonStatus(stamps: number, stampsNeeded: number, weeksElapsed: number): 'active' | 'earned' | 'missed'` — `weeksElapsed` counts season weeks whose finalize deadline has passed (capped at 8), whether or not the couple made a pact that week; `earned` as soon as `stamps >= needed`; `missed` when `weeksElapsed === 8` and not earned, or when the remaining weeks cannot reach `needed`
  - `FORFEIT_PRESETS: readonly string[]`

- [ ] **Step 1: Write the failing tests.** `seasonStatus(6,6,6)` → `earned`; `seasonStatus(5,6,8)` → `missed`; `seasonStatus(1,6,4)` → `missed` (max 5 reachable); `seasonStatus(2,6,4)` → `active`; `seasonWeekIndex('2027-01-04','2027-02-22')` → `8`; `validateDream('Weekend in Bath', 9)` → `bad_stamps`. Presets test: exactly 30 items, unique, each ≤ 40 chars, none matches `/\$|money|gambl|wager|cash|pay you/i`.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement.** `FORFEIT_PRESETS` is exactly this copy:

```
Cook dinner tonight | 20-minute massage | You pick the movie | Wash the car | Breakfast in bed |
Do the dishes for 2 days | Plan our next date | Foot rub | Make the morning coffee all week | Take out the bins for a week |
Write a love note | Run a bath | Do the grocery shop | Fold the laundry | Choose the takeaway |
Walk the dog for 3 days | Clean the bathroom | Back scratch on demand | Make a playlist for me | No phone at dinner for 3 days |
Dessert of my choice | Iron my clothes | Tidy the kitchen | Bring me a treat | Read to me tonight |
Let me pick the restaurant | Hoover the house | Plan a surprise | Make lunch for work | Sing me a song
```
- [ ] **Step 4: Run to verify pass.** `npm test -w packages/core` → all passed.
- [ ] **Step 5: Commit.** `"core: dream seasons and forfeit presets"`

---

### Task 5: Database schema and read policies

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/0001_schema.sql`, `supabase/migrations/0002_rls.sql`
- Create: `supabase/tests/package.json`, `supabase/tests/vitest.config.ts`, `supabase/tests/helpers.ts`
- Test: `supabase/tests/rls.test.ts`

**Interfaces:**
- Produces tables (snake_case; all `id uuid default gen_random_uuid()`, `created_at timestamptz default now()`):
  - `couples(id, timezone text not null, settle_weekday smallint not null default 0 check 0..6, settle_time time not null default '18:00', is_premium bool default false)`
  - `members(user_id uuid pk → auth.users on delete cascade, couple_id → couples, display_name text 1..30)`; index on `couple_id`
  - `invites(code text pk /^[A-HJ-NP-Z2-9]{8}$/, couple_id, created_by, expires_at, used_at null)`
  - `forfeit_items(id, couple_id, title, is_preset bool, created_by null, approved_by uuid[] default '{}', vetoed_by uuid null)`
  - `seasons(id, couple_id, dream_title, stamps_needed int check 4..8, first_week_start date, status text check in ('active','earned','missed') default 'active')`; partial unique index one `active` per couple
  - `pacts(id, couple_id, season_id, week_start date, status text check in ('draft','active','settled'), activation_date date null, signed_by uuid[] default '{}', settle_confirmed_by uuid[] default '{}', settle_opens_at timestamptz not null, finalize_at timestamptz not null, stamp bool null, settled_at null)`; unique `(couple_id, week_start)`
  - `commitments(pact_id, user_id, forfeit_item_id null)` pk `(pact_id,user_id)`
  - `habits(id, pact_id, user_id, title, target_per_week int check 1..7, position int)`
  - `checkins(id, habit_id, user_id, local_date date, photo_path text null)`; unique `(habit_id, local_date)`
  - `reactions(checkin_id pk, user_id, emoji text check in ('❤️','🔥','👏','😂','💪'))`
  - `rescues(id, pact_id, rescuer_id, rescued_id, act text 1..140, photo_path null, outcome text null check in ('applied','unneeded','void'))`; unique `(pact_id, rescued_id)`
  - `week_results(pact_id, user_id, outcome text, forfeit_item_id null, forfeit_status text check in ('none','owed','served'), served_at null)` pk `(pact_id,user_id)`
  - `rescue_debts(id, owed_by, owed_to, rescue_id, repaid_by_rescue_id null)`
  - SQL helper `is_member(c uuid) returns bool` (security definer, `members.couple_id = c and user_id = auth.uid()`)
- Policies: RLS on for every table; `select` allowed when the row's couple passes `is_member` (join through `pacts`/`habits` where needed). No insert/update/delete policies for `anon`/`authenticated` on any table. Storage bucket `proofs` (private); authenticated insert only when the path's first two segments are `<my couple_id>/<auth.uid()>`; select when first segment is my couple.
- `helpers.ts` produces: `makeUser(email?: string): Promise<{ id: string; client: SupabaseClient }>`, `admin: SupabaseClient`, `callApi(client, action: string, params?: object): Promise<{ status: number; body: any }>`, `makeCouple(opts?: { premium?: boolean; timezone?: string }): Promise<{ a: TestUser; b: TestUser; coupleId: string }>` (makeCouple uses `callApi` from Task 6, so until Task 6 lands the RLS test seeds with `admin`).

- [ ] **Step 1: Write the failing test** `supabase/tests/rls.test.ts`:
  - `member reads own couple, not another couple`: seed two couples with `admin`; user of couple 1 selecting `couples` gets exactly 1 row with couple 1's id.
  - `clients cannot write directly`: authenticated `insert` into `checkins` and `update` on `pacts` both return an RLS error / 0 rows changed.
  - `partner can read my check-ins`: seed a check-in for A; B's select returns it.
- [ ] **Step 2: Run to verify failure.** `npx supabase start && npm test -w supabase/tests` → FAIL (relations missing).
- [ ] **Step 3: Write the migrations** to the interface above. Apply with `npx supabase db reset`.
- [ ] **Step 4: Run to verify pass.** `npm test -w supabase/tests` → 3 passed.
- [ ] **Step 5: Commit.** `"db: schema, RLS read policies, proofs bucket"`

---

### Task 6: API function skeleton and pairing

**Files:**
- Create: `supabase/functions/api/index.ts`, `errors.ts`, `db.ts`, `actions/createCouple.ts`, `actions/setSettleSchedule.ts`, `actions/createInvite.ts`, `actions/acceptInvite.ts`
- Test: `supabase/tests/pairing.test.ts`

**Interfaces:**
- Consumes: `FORFEIT_PRESETS` (Task 4), `SettleSchedule`, `DEFAULT_SCHEDULE`, `validateSchedule` (Task 1); imports `packages/core/src/index.ts` by relative path.
- Produces:
  - `class ApiError { constructor(code: ErrorCode, status: number, message?: string) }`
  - `loadContext(userId: string): Promise<{ userId: string; coupleId: string | null; partnerId: string | null; timezone: string | null; isPremium: boolean }>`
  - Router: `index.ts` verifies the JWT (`unauthenticated` 401), zod-parses `{ action }` plus the action's own schema (`invalid_input` 400), dispatches, maps `ApiError` to its status, unknown errors to 500.
  - Actions:
    - `createCouple { timezone: string (valid IANA), displayName: string 1..30, schedule?: SettleSchedule = DEFAULT_SCHEDULE } → { coupleId }` — `already_in_couple` 409. Seeds 30 preset `forfeit_items` with `approved_by = '{}'`.
    - `createInvite {} → { code, url: 'https://pact.app/i/' + code, expiresAt }` — 7-day expiry; re-calling returns the unexpired unused code; `couple_full` 409 if partner present; `not_in_couple` 403.
    - `setSettleSchedule { weekday, time } → { schedule }` — either partner; `invalid_input` 400 if `validateSchedule` fails; never touches existing pacts.
    - `acceptInvite { code: string, displayName: string 1..30 } → { coupleId }` — codes are case-insensitive; errors `not_found` 404, `invite_expired` 410, `invite_used` 410, `own_invite` 409, `already_in_couple` 409, `couple_full` 409. Marks `used_at`.

- [ ] **Step 1: Write the failing tests** (each asserts status and `body.code`):
  - `create couple then invite then accept pairs two users` → both `loadContext` show each other as partner (assert via `members` select: 2 rows).
  - `accept is case-insensitive`.
  - `expired invite → 410 invite_expired` (set `expires_at` in the past with `admin`).
  - `used invite → 410 invite_used`; `own invite → 409 own_invite`.
  - `third user cannot join a full couple` → a fresh invite request by A returns `409 couple_full`.
  - `user already in a couple cannot create another → 409 already_in_couple`.
  - `bad timezone 'Mars/Base' → 400 invalid_input`; `no JWT → 401 unauthenticated`.
  - `couple defaults to Sunday 18:00`; `setSettleSchedule to Friday 20:30 is stored`; `time '20:10' → 400 invalid_input`; `changing the schedule leaves an existing pact's settle_opens_at unchanged` (seed the pact with `admin`).
- [ ] **Step 2: Run to verify failure.** `npx supabase functions serve api` (separate shell) then `npm test -w supabase/tests -- pairing` → FAIL.
- [ ] **Step 3: Implement** the router, `db.ts`, and four actions. Invite code: 8 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` with `crypto.getRandomValues`. Then finish `makeCouple()` in `helpers.ts` using these actions.
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"api: router and couple pairing by invite"`

---

### Task 7: Forfeit menu

**Files:**
- Create: `supabase/functions/api/actions/approveForfeit.ts`, `proposeForfeit.ts`, `vetoForfeit.ts`
- Test: `supabase/tests/forfeits.test.ts`

**Interfaces:**
- Produces:
  - `approveForfeit { itemId } → { active: boolean }` — adds caller to `approved_by` (idempotent); `active` when both members approved and not vetoed.
  - `proposeForfeit { title: string 1..40 trimmed } → { itemId }` — `premium_required` 402 on free tier; creator auto-approves; rejects titles matching the Global Constraints money regex with `invalid_input`.
  - `vetoForfeit { itemId } → {}` — sets `vetoed_by`; item never active again. A vetoed item already chosen on a **draft** pact is cleared from that commitment (and both signatures reset); on active pacts it stays for that week.
  - SQL view `active_forfeits(couple_id, id, title)` for the app.
- [ ] **Step 1: Write the failing tests:** `item becomes active only after both approve`; `approve twice is idempotent`; `free couple cannot propose custom → 402 premium_required`; `premium proposal 'Pay me $20' → 400 invalid_input`; `veto removes from active_forfeits and clears it from a draft commitment`; `cannot approve another couple's item → 404 not_found`.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement** the three actions and add the view in a new migration `0004_active_forfeits.sql`.
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"api: shared forfeit menu with approvals and veto"`

---

### Task 8: Dream creation, pact drafting and signing

**Files:**
- Create: `supabase/functions/api/actions/startSeason.ts`, `saveDraft.ts`, `signPact.ts`
- Test: `supabase/tests/pacts.test.ts`

**Interfaces:**
- Consumes: `validateDream`, `validateHabits`, `setupWeekOptions`, `localDate`, `maxHabits`, `settleOpensAt`, `finalizeDeadline` (Tasks 1–4).
- Produces:
  - `startSeason { dreamTitle, stampsNeeded? = 6, firstWeekStart } → { seasonId }` — `firstWeekStart` must be in `setupWeekOptions(today, settleWeekday, existing)`; `limit_exceeded` 409 if an active season exists.
  - `saveDraft { weekStart, habits: HabitDraft[], forfeitItemId } → { pactId }` — creates the pact (status `draft`, linked to the active season; `not_found` if none; stores `settle_opens_at` and `finalize_at` from the couple's current schedule) or replaces the caller's habits/commitment on it. Any save clears both `signed_by`. Errors: `partner_missing` 409, `pact_locked` 409 if status ≠ draft, `forfeit_not_active` 409, `limit_exceeded`/`invalid_input`/`target_too_high` 400 mapped from `DraftError`, `date_out_of_range` 400 if `weekStart` not in `setupWeekOptions`.
  - `signPact { pactId } → { status: 'draft' | 'active' }` — requires both partners to have a commitment with ≥1 habit (`partner_missing`). When the second signature lands: `status = 'active'`, `activation_date = max(today local, week_start)`, and re-validates both partners' habits against that activation date (`target_too_high` → stays draft, signatures cleared).
- [ ] **Step 1: Write the failing tests:**
  - `both save and sign → active with activation_date = week_start when signed on the settle day before the week` (pin "today" via an `X-Pact-Now` header the router honours only when env `PACT_ALLOW_CLOCK_OVERRIDE=1`, set in local `.env` for tests only).
  - `solo user cannot save a draft → 409 partner_missing`.
  - `editing after one signature clears it`.
  - `saving on an active pact → 409 pact_locked`.
  - `free tier with 2 habits → 400 limit_exceeded`.
  - `signed Thursday with target 5 → stays draft, 400 target_too_high`.
  - `forfeit not approved by both → 409 forfeit_not_active`.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement** the three actions plus `now(req): Date` in `db.ts` (the clock override above).
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"api: dream seasons, pact drafts and signing"`

---

### Task 9: Check-ins, photo proof and reactions

**Files:**
- Create: `supabase/functions/api/actions/checkIn.ts`, `undoCheckIn.ts`, `react.ts`
- Test: `supabase/tests/checkins.test.ts`

**Interfaces:**
- Consumes: `checkinDateAllowed`, `localDate`, `finalizeDeadline` (Tasks 1–2).
- Produces:
  - `checkIn { habitId, localDate?: string (defaults to today local), photoPath?: string } → { checkinId, count, target }` — `not_your_habit` 403; `date_out_of_range` 400; `week_finalized` 409 if pact settled or now ≥ the pact's `finalize_at`; duplicate `(habit, date)` returns the existing check-in with 200 (photo added if the existing one had none). `photoPath` must start with `<coupleId>/<userId>/`.
  - `undoCheckIn { checkinId } → { count }` — own check-ins only, same `week_finalized` rule; deletes the storage object.
  - `react { checkinId, emoji } → {}` — partner only (`not_your_habit` 403 for own check-in); upsert replaces emoji.
- [ ] **Step 1: Write the failing tests:** `check-in counts toward target`; `same habit same day twice → one row, both 200, count 1`; `date before activation → 400 date_out_of_range`; `future date → 400 date_out_of_range`; `partner's habit → 403 not_your_habit`; `after the pact's finalize_at → 409 week_finalized`; `partner reacts, own reaction → 403`; `undo removes it and count drops`; `photo path in another couple's folder → 400 invalid_input`.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"api: check-ins with photo proof and partner reactions"`

---

### Task 10: Rescue

**Files:**
- Create: `supabase/functions/api/actions/rescue.ts`
- Test: `supabase/tests/rescue.test.ts`

**Interfaces:**
- Produces: `rescue { pactId, act: string 1..140, photoPath?: string } → { rescueId }` — caller rescues their partner on an `active` pact before finalisation. Errors: `pact_locked` 409 if the pact is not `active`; `rescue_not_allowed` 409 when the partner has already met every target right now, or a rescue for the partner already exists this week; `week_finalized` 409. The outcome (`applied`/`unneeded`/`void`) is decided only at settlement (Task 11).
- [ ] **Step 1: Write the failing tests:** `partner behind can be rescued`; `second rescue same week → 409 rescue_not_allowed`; `partner already on target → 409 rescue_not_allowed`; `draft pact → 409 pact_locked`.
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"api: partner rescue"`

---

### Task 11: Settle-up, finalisation and season progress

**Files:**
- Create: `supabase/functions/api/actions/confirmSettle.ts`, `finalizeDue.ts`, `serveForfeit.ts`, `supabase/functions/api/settle.ts`, `supabase/migrations/0003_cron.sql`
- Test: `supabase/tests/settle.test.ts`

**Interfaces:**
- Consumes: `computeWeekResults`, `seasonStatus`, `settleOpensAt`, `finalizeDeadline` (Tasks 1, 3, 4).
- Produces:
  - `finalizePact(pactId: string): Promise<void>` in `settle.ts` — single transaction via a Postgres function `finalize_pact(pact_id, payload jsonb)` that does `update pacts set status='settled' ... where id = $1 and status = 'active'` first and returns early if 0 rows (this is the idempotency guard). Writes `week_results`, rescue outcomes, debts, `stamp`, then recomputes the season status with `seasonStatus(stamps, needed, weeksElapsed)`.
  - `confirmSettle { pactId } → { finalized: boolean, preview: SettlementResult }` — `settle_not_open` 409 before the pact's `settle_opens_at`; adds caller to `settle_confirmed_by`; finalises when both confirmed. Returns the live preview either way (the reveal screen uses it).
  - `finalizeDue {}` — only callable with the service-role key (cron); finalises every `active` pact whose `finalize_at` has passed; marks `draft` pacts past their week as `settled` with no results (no stamp); and recomputes every active season's status so weeks with no pact at all still count toward the 8.
  - `serveForfeit { pactId } → {}` — only the forfeit's **receiver** (the partner of the one who owes) marks it served.
  - `0003_cron.sql`: `pg_cron` job hourly at minute 5 calling the function with `pg_net` and the service key from Vault.
- [ ] **Step 1: Write the failing tests:**
  - `confirm before settle_opens_at → 409 settle_not_open` (couple with Friday 20:30 schedule).
  - `both confirm → settled, results match core` (A delivers, B misses → B `owes` with B's forfeit, `stamp=false`).
  - `simultaneous confirms finalise once` (fire both with `Promise.all`; assert one `week_results` row per user and `settled_at` set once).
  - `rescue applied creates a debt; next week's reverse rescue repays it`.
  - `finalizeDue settles overdue pacts and is idempotent` (run twice).
  - `sixth stamp marks season earned`; `a season with 8 elapsed weeks and 5 stamps is missed even if 3 of those weeks had no pact`.
  - `only the receiver can serve a forfeit` (owner → 403 `not_your_habit`).
- [ ] **Step 2: Run to verify failure.**
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run to verify pass.** Then run the whole API suite: `npm test -w supabase/tests` → all passed.
- [ ] **Step 5: Commit.** `"api: settle-up, finalisation cron and dream progress"`

---

### Task 12: Account deletion

**Files:**
- Create: `supabase/functions/api/actions/deleteAccount.ts`
- Test: `supabase/tests/account.test.ts`

**Interfaces:**
- Produces: `deleteAccount {} → {}` — deletes the caller's storage objects and auth user (cascades `members`). If a partner remains: the couple's `draft`/`active` pacts and `active` season are deleted, open debts and unserved forfeits removed, unused invites deleted; the partner stays in the couple alone and can invite again. If nobody remains, the couple row is deleted.
- [ ] **Step 1: Write the failing tests:** `deleting A leaves B alone with no active pact and able to createInvite`; `deleting the last member removes the couple`; `A's photos are gone from storage`.
- [ ] **Step 2: Run to verify failure.** **Step 3: Implement.** **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"api: account deletion"`

---

### Task 13: Mobile app scaffold, auth and API client

**Files:**
- Create: `apps/mobile` via `npx create-expo-app@latest apps/mobile --template default@sdk-58`, then: `src/supabase.ts`, `src/api.ts`, `src/queries.ts`, `src/copy.ts`, `app/_layout.tsx`, `app/sign-in.tsx`, `app/i/[code].tsx`
- Modify: `apps/mobile/app.json` — `scheme: "pact"`, associated domain `applinks:pact.app`, Android intent filter for `https://pact.app/i/*`
- Test: `apps/mobile/__tests__/api.test.ts`, `apps/mobile/__tests__/signIn.test.tsx`

**Interfaces:**
- Consumes: the API contract (File Structure section).
- Produces:
  - `api<T>(action: ActionName, params?: object): Promise<T>` — throws `ApiFailure { code: ErrorCode; message: string }` on `ok:false`, and `ApiFailure { code: 'network' }` on fetch failure.
  - Query hooks in `queries.ts`: `useMe()`, `useCouple()`, `useCurrentPact()`, `useActiveForfeits()`, `useSeason()`; mutations call `api()` then invalidate the matching keys.
  - Root layout redirect order: no session → `/sign-in`; no couple → `/onboarding`; no active season → `/dream/new`; otherwise `/(tabs)/week`. `/i/[code]` stores the code and routes to sign-in or accept.
- [ ] **Step 1: Write the failing tests:** `api() unwraps data on ok`; `api() throws ApiFailure with server code`; `api() throws code 'network' when fetch rejects`; sign-in screen: entering an email and pressing "Send code" calls `supabase.auth.signInWithOtp` with that email, then shows the 6-digit code field.
- [ ] **Step 2: Run to verify failure.** `npm test -w apps/mobile` → FAIL.
- [ ] **Step 3: Implement.** Auth is email OTP code (no magic link) so it works in Expo Go; Sign in with Apple moves to Plan 2.
- [ ] **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"mobile: scaffold, email sign-in, api client"`

---

### Task 14: Onboarding, pairing, settle schedule, Dream and settings screens

**Files:**
- Create: `apps/mobile/app/onboarding/index.tsx` (name, timezone from `Intl.DateTimeFormat().resolvedOptions().timeZone` editable, and "When do you want to settle up each week?" day + time picker defaulting to Sunday 6:00 PM), `app/settings.tsx` (change settle day/time, with the note "Changes start from your next pact."; also hosts Delete account), `onboarding/invite.tsx` (shows code, native Share sheet with the invite URL, "Waiting for your partner" polled every 5 s), `onboarding/join.tsx` (enter code), `app/dream/new.tsx`
- Test: `apps/mobile/__tests__/onboarding.test.tsx`, `dream.test.tsx`

**Interfaces:**
- Consumes: `createCouple`, `setSettleSchedule`, `createInvite`, `acceptInvite`, `startSeason`, `deleteAccount`, hooks from Task 13.
- Produces: no new interfaces.
- [ ] **Step 1: Write the failing tests:** `create flow calls createCouple then shows the invite code`; `join with an expired code shows "This invite has expired. Ask your partner for a new one."`; `own code shows "That's your own invite. Send it to your partner."`; `dream form rejects 9 stamps and defaults to 6`; `onboarding sends the chosen Friday 8:30 PM as { weekday: 5, time: '20:30' }`; `settings change calls setSettleSchedule and shows "Changes start from your next pact."`; `Delete account asks for confirmation, then calls deleteAccount and signs out`.
- [ ] **Step 2: Run to verify failure.** **Step 3: Implement**, putting the three error strings and every other label in `copy.ts`. **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"mobile: onboarding, pairing and dream setup"`

---

### Task 15: Forfeit menu and weekly pact setup

**Files:**
- Create: `apps/mobile/app/forfeits.tsx`, `app/pact/setup.tsx`
- Test: `apps/mobile/__tests__/forfeits.test.tsx`, `pactSetup.test.tsx`

**Interfaces:**
- Consumes: `approveForfeit`, `proposeForfeit`, `vetoForfeit`, `saveDraft`, `signPact`; `maxHabits`, `validateHabits`, `daysLeftInWeek` from core (imported via workspace for instant client-side validation; server remains authoritative).
- Produces: no new interfaces.
- [ ] **Step 1: Write the failing tests:**
  - forfeits: items show "You ✓ / Partner ✓" approval state; "Add your own" is shown locked with "Premium" on free tier; veto asks for confirmation then calls `vetoForfeit`.
  - pact setup: free tier hides "Add habit" after one habit; target stepper stops at `daysLeftInWeek`; forfeit picker lists only active items; "Sign the pact" is disabled until the partner has saved, with text "Waiting for {partner} to add their habits"; after both sign, routes to `/(tabs)/week`.
- [ ] **Step 2: Run to verify failure.** **Step 3: Implement.** **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"mobile: forfeit menu and pact setup"`

---

### Task 16: This-week screen: check-ins, photos, reactions, rescue

**Files:**
- Create: `apps/mobile/app/(tabs)/_layout.tsx`, `(tabs)/week.tsx`, `src/components/HabitCard.tsx`, `src/components/RescueSheet.tsx`, `src/uploadProof.ts`
- Test: `apps/mobile/__tests__/week.test.tsx`

**Interfaces:**
- Consumes: `checkIn`, `undoCheckIn`, `react`, `rescue`; `expo-image-picker`.
- Produces: `uploadProof(coupleId: string, userId: string, uri: string): Promise<string>` — resizes to max 1600 px JPEG 0.7 with `expo-image-manipulator`, uploads to `proofs/<coupleId>/<userId>/<uuid>.jpg`, returns the path.
- [ ] **Step 1: Write the failing tests:**
  - `shows my habits and my partner's, each as "count / target"`.
  - `tapping check-in shows a pending state, then the tick after the server responds`.
  - `failed check-in reverts and shows "Couldn't save. Tap to retry."` (mock `api` rejects with `network`; assert no tick rendered) — Review Focus 5.
  - `partner's check-in shows a reaction picker with the five emoji`.
  - `"Rescue {partner}" appears only when the partner is behind on at least one habit, and opens a sheet requiring an act of care (1..140 chars)`.
- [ ] **Step 2: Run to verify failure.** **Step 3: Implement** (no optimistic ticks). **Step 4: Run to verify pass.**
- [ ] **Step 5: Commit.** `"mobile: weekly check-ins, proof photos, reactions, rescue"`

---

### Task 17: Settle-up reveal and Dream progress

**Files:**
- Create: `apps/mobile/app/settle/[pactId].tsx`, `app/(tabs)/dream.tsx`, `app/(tabs)/history.tsx`
- Test: `apps/mobile/__tests__/settle.test.tsx`, `dreamTab.test.tsx`

**Interfaces:**
- Consumes: `confirmSettle`, `serveForfeit`, `useSeason()`, `SettlementResult` type from core.
- Produces: no new interfaces.
- [ ] **Step 1: Write the failing tests:**
  - week tab shows a "Settle up" banner from the pact's `settle_opens_at` (inject clock) and not before.
  - reveal shows each partner's outcome in sequence: "Delivered", "Rescued by {partner}", or "Owes: {forfeit}"; "Stamp earned" only when `stamp` is true.
  - after confirming, the button reads "Waiting for {partner}" until finalised.
  - history: the receiver sees "Mark as served" on an owed forfeit; the one who owes does not.
  - dream tab: 8 slots, filled per stamp, "{stamps}/{needed} stamps"; earned state shows "You did it! Time for {dream}." and a "Start a new season" button.
- [ ] **Step 2: Run to verify failure.** **Step 3: Implement.** **Step 4: Run to verify pass.** Then full suites: `npm test --workspaces` → all passed.
- [ ] **Step 5: Manual check on device.** `npx expo start` with two simulators signed in as two test users; run one full week using the `X-Pact-Now` override (pair → dream → pact → check-ins → rescue → settle → serve). Note any defects as new failing tests before fixing.
- [ ] **Step 6: Commit.** `"mobile: settle-up reveal, dream progress, history"`
