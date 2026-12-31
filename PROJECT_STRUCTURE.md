# Pact: Project Structure

Where code lives and which part may use which. `product_plan.md` says what the app does, `design.md` how it looks. If you add, move or remove a folder, update this file in the same commit.

Marks: **D0** to **D6** arrive with the build tasks in `design.md`. No mark means it exists today.

## 1. The big picture

One npm workspaces monorepo with three parts:

```
apps/mobile        what people see      Expo SDK 58, Expo Router, React Query
     |  reads: supabase-js, limited by RLS
     |  writes: api('actionName', params)
     v
supabase           what is stored       Postgres, one Edge Function (`api`), Storage
     |
     v
packages/core      what the rules are   plain TypeScript, no I/O
```

| Part | May import | Must not |
| --- | --- | --- |
| `packages/core` | `date-fns`, `@date-fns/tz` | React, Supabase, the network, the system clock. Pass dates in |
| `supabase/functions` | `packages/core` | Anything from `apps/mobile` |
| `apps/mobile` | `@pact/core` | Anything from `supabase/`. The app never writes to a table directly |

**Where does a rule go?**

- A calculation (targets, a good week, earliest arrival) goes in `packages/core`, with a unit test.
- Something that must happen all at once (sealing, making a week final) goes in a SQL function that locks the couple's row.
- Checking input and who is asking goes in the action file.
- The app only shows results. It may use `@pact/core` to preview them.

## 2. The whole tree

```
pact/
├── product_plan.md  design.md  PROJECT_STRUCTURE.md
├── package.json                    workspaces: packages/*, apps/*, supabase/tests
├── tsconfig.base.json
├── .claude/skills/                 Expo's agent skills; versions in skills-lock.json
├── docs/
│   ├── demo.md                     run the app locally with a demo couple
│   └── superpowers/plans/          one implementation plan per milestone
├── scripts/demo-seed.ts
│
├── packages/core/
│   ├── src/
│   │   ├── time.ts                 dates, weeks, settle times
│   │   ├── habits.ts               limits, targets, pace
│   │   ├── settlement.ts           what a week ends with
│   │   ├── dream.ts                steps, earliest arrival
│   │   ├── presets.ts              favour menu, money words
│   │   ├── words.ts                banned words, for app text and notifications
│   │   └── index.ts                the only entry point
│   └── test/                       one test file per source file
│
├── supabase/
│   ├── migrations/                 run in order; 0010 on hold the current rules
│   ├── functions/api/
│   │   ├── index.ts                sign-in check, input check, routing, errors
│   │   ├── actions/                one file per action, listed in actions/index.ts
│   │   ├── db.ts  errors.ts  schemas.ts
│   │   ├── sync.ts                 brings a couple up to date; most actions call it first
│   │   ├── settle.ts               making a week final
│   │   ├── favours.ts  dreams.ts  pictures.ts
│   │   └── leave.ts                leaving, shared by leaveCouple and deleteAccount
│   └── tests/                      API tests against a local Supabase
│
└── apps/mobile/
    ├── app/                        routes only (section 3)
    ├── src/                        everything else (section 4)
    ├── __tests__/                  all app tests
    ├── assets/images/
    ├── app.json  jest.setup.ts  test-utils.tsx  test-tree.ts
```

## 3. Routes: `apps/mobile/app/`

Every file here is a screen address, so nothing else may live here.

```
app/
├── _layout.tsx                     providers, and who may be where (src/routing.ts)
├── index.tsx
├── sign-in.tsx
├── onboarding/                     index, invite, join
├── i/[code].tsx                    invite links
├── (tabs)/
│   ├── _layout.tsx
│   ├── today.tsx                   placeholder, built in D3
│   ├── dream.tsx                   D2
│   ├── jar.tsx                     D2 empty, D4 full
│   └── us.tsx                      D2 for someone on their own, D6 full
├── habit/new.tsx  habit/[id].tsx   D3
├── dream/new.tsx  dream/[id].tsx   D2, D6
├── settle/[week].tsx               D4
├── calendar.tsx                    D6
├── favours.tsx
├── settings.tsx
└── dev/                            the component gallery: gallery, sheet. Development builds only
```

**New routes stay thin.** A route reads its URL parameters and renders one screen from `src/screens/`:

```tsx
import { HabitDetail } from '../../src/screens/habitDetail';

export default function HabitRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <HabitDetail habitId={id} />;
}
```

`sign-in`, `onboarding` and `settings` stay as they are until D2 redesigns them.

## 4. App code: `apps/mobile/src/`

```
src/
├── ui/                             the shared components of design.md section 4, one file each
│   ├── theme.ts  fonts.ts          every colour, size and font
│   ├── seal.ts  arcs.ts            shapes and places as plain numbers, tested without drawing
│   ├── carousel.ts  dreamPath.ts  photo.ts
│   └── art/                        pictures copied from the boards, with their own colours
├── screens/                        D2 on; gallery/ is the component gallery
│   └── today/                      one folder per screen
│       ├── index.tsx               exports Today
│       └── SettleCard.tsx          a part that only Today uses
├── api.ts                          api(): the only way to write
├── queries.ts                      React Query hooks: the only place that reads tables
├── types.ts                        row types, matching the migrations
├── supabase.ts  auth.ts  routing.ts
├── copy.ts                         every word the app shows
├── errors.ts  invite.ts  schedule.ts  uploadProof.ts  demo.ts
├── SchedulePicker.tsx              joins ui/ or a screen folder in D2
└── ui.tsx                          first shared UI; emptied and deleted in D0 to D2
```

| You are adding | Put it in |
| --- | --- |
| A component two or more screens use | `src/ui/` |
| A component one screen uses | that screen's folder |
| A colour, size, spacing or font | `src/ui/theme.ts`, never a literal in a screen |
| Text | `src/copy.ts` |
| A read | a hook in `queries.ts`. Past about 400 lines, split it into `src/queries/` by subject: `habits.ts`, `dreams.ts`, `weeks.ts`, `favours.ts` |
| A write | `useApiMutation('actionName')`, with its entry in `invalidates` |

While `ui.tsx` and `ui/` both exist, `'../src/ui'` means the old **file**. Import new components by their own path, such as `'../src/ui/Seal'`.

## 5. Naming and tests

| Thing | Convention | Example |
| --- | --- | --- |
| Component file | PascalCase | `HoldSeal.tsx` |
| Other TypeScript file | camelCase | `uploadProof.ts` |
| Screen folder | camelCase, with `index.tsx` | `screens/habitDetail/` |
| Route | kebab-case, because it becomes a URL | `sign-in.tsx` |
| API action | camelCase verb; file name = action name | `sealHabit.ts` |
| Migration | next number and snake_case. Never edit one that is on `main` | `0011_weeks_and_habits.sql` |
| Styles | `StyleSheet.create` at the bottom of the component file | |
| Import in `packages/core` and `supabase/functions` | with the `.ts` ending, because Deno needs it | `'./time.ts'` |

| Tests | Folder | Run |
| --- | --- | --- |
| Rules | `packages/core/test/` | `npm test -w @pact/core` |
| API and database | `supabase/tests/` | `npm test -w @pact/api-tests`, with local Supabase running |
| App | `apps/mobile/__tests__/`, with `ui/` and `screens/` inside | `npm test -w @pact/mobile` |

## 6. Where this differs from Expo's default

Expo's recommended layout is meant for new projects and says not to move an existing app to match it. We follow its two main ideas: routes only in `app/`, and screen bodies in `screens/`. We keep three things the project already does:

| Expo's default | Pact | Why |
| --- | --- | --- |
| `src/app/` | `app/` next to `src/` | Both work. Moving would touch every import and the paths in `design.md`, for no gain |
| kebab-case file names | PascalCase and camelCase | All existing files use it, and `design.md` names components this way |
| Tests beside the code | `__tests__/` | All test files and the plans already use it |

There is no `app/api/` or `src/server/`. Pact's server is the Supabase Edge Function.
