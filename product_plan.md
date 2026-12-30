# Pact: Product Plan

**Product:** Pact (working name), by AchieveTogether
**Pitch:** "Bet on each other." A weekly game for couples. Each partner makes their own small habits, each habit carries a favour for the other if the week slips, and good weeks move them both along a path to a real Dream. The app is the referee, so neither partner has to nag.
**Based on:** "AchieveTogether: market research and concept pick" (Dec 14, 2026) and new research into the apps it names (sources at the end).
**Visual and UX design:** in `design.md`, which follows the approved design, **Variant D**. This document defines **what** the app does, not how it looks.
**Last updated:** Dec 30, 2026, to match Variant D. Section 3.3 lists every rule that changed.

---

## 1. Scope

**In this plan:** the Pact product. The weekly game loop, its features, the main page structure, the core rules, notifications, and the data the app needs.

**Not in this plan:**
- Paywall, subscriptions, free trial, premium tiers (every couple gets every feature for now)
- Onboarding flow (no intro slides, quiz or tutorial). Sign-in and pairing are kept only as plain functional steps, because the game needs two people. Someone still waiting for their partner can start alone.
- Visual design (colours, typography, illustrations, animations): see `design.md`
- AI coach, Apple Health / Google Fit auto check-ins, themed forfeit packs, localisation, web checkout

---

## 2. What other apps teach us

This is the original research. Some ideas in the "What Pact takes" columns are now on hold (Rescue, Grace Pass, Cheers, reactions, the Together Ritual); section 4.2 has the current status.

### 2.1 Couples apps

| App | Key features | What works | What fails | What Pact takes |
| --- | --- | --- | --- | --- |
| **Paired** | Daily question, quizzes, expert courses, streak | A small daily ritual keeps couples coming back; reviewers care about their streak | Talk only; questions get repetitive; reviewers say notifications stop firing and the habit dies; streak and history lost when re-pairing | Reliable reminders sent by the server; a weekly ritual instead of a daily chore; history belongs to the couple and is never lost |
| **Agapé** | One question a day; answers are hidden until both partners reply; a notification when both answers are in | The "both must answer to see" reveal creates curiosity and fairness | No action, no planning | **Hidden-until-both reveal** for the weekly reflection and the settle-up |
| **Kyupid** | Earn points by doing tasks, redeem them for "love coupons"; both get notified when a coupon is used | Coupons and favours are fun and personal | Nothing is committed up front, so nothing is at stake; coupons can't be reused | Forfeits are **favours**, agreed **before** the week; a **Forfeit Jar** tracks what is owed and what was served |
| **Lovewick / Connected / Lasting** | Question libraries, date ideas, AI coaching, counselling programs | Relationship framing | Feels like homework; partners drop off | Keep effort tiny: a 3-minute weekly setup, a one-tap check-in |
| **Couple habit clones** (Gipfl, Habitomo, streakmate, Hum, DuoMode) | Shared daily checklist, joint daily streak, "nudge your partner" | Easy to understand | All the same; joint daily streaks break when one person misses a day; the partner becomes the enforcer | **No daily streak**; **no nudge button**; partner only cheers, reacts and rescues |

### 2.2 Habit and accountability apps

| App | Key features | What works | What fails | What Pact takes |
| --- | --- | --- | --- | --- |
| **Duolingo (Friend Streak, Friends Quests)** | A shared streak with a friend, weekly shared quests, high-fives, streak freeze | Friend Streaks raised daily lesson completion by 22%; weekly shared goals; freezes forgive a missed day | Their own PM: streaks can't save a product with no real value | Weekly shared goal at the core; a limited **Grace Pass** as the "freeze"; positive-only **Cheers** |
| **Finch** | Pet grows when you do self-care; friends send gifts and encouragement; widgets | Emotional warmth; every small action gets feedback | Reviewers felt they were "feeding the app"; gems and events distract | Warm feedback for every check-in (partner reactions, cheers), but the reward is **real** (the Dream), not virtual currency |
| **Habitica (party quests)** | Missed tasks damage the whole party; task names stay private | Others depending on you is motivating | Shared damage feels like punishment | Shared stakes only on the Dream stamp; a partner's miss is a chance to **Rescue**, not damage |
| **stickK / Beeminder** | Commitment contracts with money stakes and a referee | stickK users with a referee plus stakes report much higher success (about 61% vs 15% in weight loss) | Money, and a human referee who has to police you | The **app** is the referee; the partner is a witness and supporter; stakes are favours, never money |
| **Habitify, Todoist** | Skip a day, vacation / off mode | Life happens; forgiveness prevents quitting | Becomes a "never lose" button | Grace Pass is **limited** (one per partner per season) and the **partner** grants it |
| **Streaks / Loop** | "Don't break the chain" vs a habit-strength score | Loop's softer score is more forgiving | Strict chains make users quit after one miss | **Weekly targets** ("3x this week") instead of daily chains; a **pace** indicator instead of a streak |

### 2.3 Lessons that shape the product

1. **Weekly beats daily.** A weekly target forgives one bad day; joint daily streaks drive couples to quit.
2. **The partner must never be the enforcer.** Every competitor turns the partner into a nagger. In Pact, only the app reminds and only the app says "behind".
3. **Stakes need to be agreed up front and fun.** Commitment before the week (stickK) plus favours as stakes (Kyupid) is the hook nobody has combined.
4. **Hidden-until-both reveals are powerful** (Agapé). They turn settle-up into a small event.
5. **Forgiveness has to be limited and social** (Duolingo freeze, Habitify skip), or it stops meaning anything.
6. **Finish lines fight churn.** Dreams with a real reward give a reason to start again, which matters given the roughly 72% year-one cancellation rate in subscription apps.
7. **Reminders must actually arrive.** The top Paired complaint is notifications that stop working.

---

## 3. Core concept

### 3.1 How it works

| Moment | What happens | Who |
| --- | --- | --- |
| **Choose a Dream** | Name a real reward, add a photo or pick a postcard, choose how many steps away it is, and pick the habits that count. Both agree. | Both |
| **Make a habit** | Fill in one sentence: what, when or where, who you become. Then choose the favour your partner gets if your week slips. Press and hold to seal your half; your partner seals the other half. | One partner makes it, the other seals it |
| **During the week** | Press and hold a habit when it's done. The app counts "2 of 3 this week" and sends reminders. | Each partner; the app referees |
| **Settle-up** (the couple's chosen day and time) | See how the week went. Both say how it felt. Favours from habits that slipped go in the Jar. | Both |
| **A step** | If you both kept the habits that count, you take one step on the path to the Dream. A slower week costs nothing: you rest where you are. | Both |
| **Arriving** | The last step reaches the Dream. It moves to your past dreams, and you choose the next one. | Both |

### 3.2 Core rules

**Couple**
- Exactly two partners. A person belongs to one couple at a time.
- The couple has one timezone. All "days" and "weeks" are measured in it.
- The couple picks a **settle day and time** (default Sunday 18:00). Either partner can change it; a change applies from the next week.
- Either partner can leave. The running week ends without favours or a step, the Dream stops, and both keep reading what they shared, but nobody can change it.
- The partner who stays goes on alone with copies of their running habits, as someone without a partner. The preset favours and the ones they wrote come along. A later partner never sees the earlier couple's history.

**Habits**
- Each partner has **1 to 3 habits** at a time.
- A habit has four parts: **what** ("read 10 pages"), **when or where** ("after dinner"), **who I become** ("a reader"), and **the favour** ("breakfast in bed"). Each part is up to 40 characters.
- It also has a **weekly target of 1 to 7 times, on any days**. Pact never asks for fixed weekdays and never counts daily streaks.
- Optional per habit: a reminder time, and whether it **counts toward the Dream**.
- In a couple, a habit starts when **both have sealed it**. Until then it shows as waiting and nothing is owed.
- The partner has two answers to a new habit: **seal it** or **suggest a change**. There is no "no" button. They can suggest how often, when or where, and the favour, with an optional line (up to 80 characters). **What** the habit is and **who I become** stay the owner's.
- Sending a suggestion also seals the partner's half of that version. The owner chooses "Yours" or "Sam's" for each change. All of the partner's: the habit starts at once. Anything else goes back to the partner, who can seal it or suggest again.
- If a habit isn't sealed by both within **7 days** of the last answer, it **rests**: it leaves Today, nothing is owed, and the owner can ask again, change it or let it go.
- Habits **carry over** from week to week until the owner changes or ends them. There is no weekly setup to redo.
- Changing the target or the favour needs the partner's seal again and applies from the next week. The partner can suggest a change here too; until both agree, the habit goes on as it was. Changing the wording, the reminder or the Dream switch doesn't need a seal.
- Turning the Dream switch on applies to this week; turning it off applies from the next, so a habit can't be switched off to save a week.
- A habit sealed mid-week starts that day. For that first week only, its target is lowered to the days left if it is higher.

**Before the partner joins**
- Someone without a partner can make habits and check in right away. Their own seal is enough to start. The favour isn't asked for, and nothing is owed.
- A Dream can be prepared and saved, but no steps are taken. Their weeks close by themselves at the settle time and stay in the history.
- When the partner joins, the owner picks a favour for each habit and sends them to the partner, who seals or suggests a change as usual. Check-ins go on meanwhile, and everything done before stays.
- If the two people's weeks run on different days, the joiner's running week ends as it stands and stays in their history. In the couple's week their habits start on the day they join.
- Once sealed, the favour counts **from the next week**. Steps start only after both have agreed on a Dream.
- A habit that started this way **doesn't rest** after 7 days without a seal. It goes on without a favour and doesn't count toward the Dream until it is sealed.
- This is only for someone without a partner. A couple's new habits always need both halves; there are no private habits in the first release.

**Weeks and check-ins**
- A week is the 7 days ending on the settle day.
- One check-in per habit per day. Checking in twice on the same day does nothing.
- You can check in for today or an earlier day of the current week, never for a future day or a day before the habit was sealed.
- You can undo a check-in until the week is final.
- Weeks never overlap. A new settle day can leave up to 6 days between two weeks, and there are no check-ins on those days.
- An optional photo can be added to a check-in.

**Settle-up**
- Opens at the settle time on the settle day. Each partner opens it and confirms. When both confirm, the week is final.
- If someone doesn't confirm, the week becomes final automatically **18 hours** after settle-up opens. Check-ins are then locked.
- A habit is **kept** if it reached its target. If it didn't, the week **slipped** for that habit.
- **Each habit that slipped puts its own favour in the Jar.** Two habits that slip mean two favours. There is no limit.
- Both partners answer "How did this week feel?" (Heavy, Bumpy, Steady, Warm, Wonderful) and can add a best moment. Answers stay hidden until both have answered.

**Favours and the Jar**
- A menu of about 30 preset favours plus custom ones. A favour can be used only when **both** said yes. A new one written while making a habit is approved when the partner seals that habit.
- Either partner can take a favour off the menu at any time. A habit that used it needs a new favour before the next week starts. Until both agree on one, the habit goes on and owes nothing.
- Favours are never money, never punishment, never humiliation. No gambling words in the app.
- An owed favour sits in the **To do** jar until the **receiver** marks it done. It then moves to the **Done** jar for good, with an optional photo and a one-line memory.
- "Shake out a memory" shows one random favour from the Done jar.

**Dream and steps**
- A Dream has a name (up to 60 characters), a picture (the couple's own photo or a postcard) and **4 to 12 steps, default 8**. The couple chooses the number.
- **One good week is one step.** A week is good when **both** partners kept **every habit that counts toward the Dream**. A habit that doesn't count can still owe a favour, but never blocks a step.
- Each partner picks their own counting habits, at least one each.
- **There is no deadline and no way to lose a Dream.** A week that isn't good adds nothing and removes nothing.
- A Dream agreed after a week's last day takes no step for that week, even if the week isn't final yet.
- "Earliest arrival" is the settle day of the week in which the last step would land if every remaining week were good.
- A Dream starts when both agree. The partner can **say yes** or **suggest changes** to the name, the picture and the number of steps, with an optional line. The answer works as it does for a habit: "Yours" or "Sam's" for each change, and the Dream starts once both have said yes to the same version.
- A Dream nobody has agreed on yet waits without a time limit, and either partner can start a new suggestion.
- Name and picture can be changed at any time. Changing the number of steps needs both, and it can't go below the steps already taken plus one.
- One Dream at a time. The next one can be saved ahead. Past dreams keep their steps, dates and best moments forever.

**Pace** (worked out every day, used only to decide on reminders; never shown to the partner)
- **Done:** target reached. **On track:** more days left than check-ins needed. **Tight:** exactly as many days left as check-ins needed. **Out of reach:** more check-ins needed than days left.

### 3.3 What changed from the first plan

| Topic | First plan | Now |
| --- | --- | --- |
| Dream length | A season of exactly 8 weeks, 4 to 8 stamps, could be "missed" | 4 to 12 steps chosen by the couple, no deadline, can't be missed |
| What earns progress | Both met every habit | Both met every habit **that counts toward the Dream** |
| Commitment | A new pact set and signed every week | Habits carry over; each new habit is sealed once by both |
| Favour | One per partner per week | One **per habit** |
| Reflection | "What was the best moment of our week?" | A five-step feeling, plus an optional best moment |
| Jar | You owe / Owed to you / Menu | A To do jar and a Done jar with memories; the menu opens from the Jar |
| Dream picture | Later (P2) | Part of choosing a Dream |
| Home page | Partner's habits, stakes and activity feed | Only your habits and the Dream card. The partner's week is in the calendar and the Dream tab |

---

## 4. Features

Priority: **P0** = needed for the game to work, **P1** = planned for the first release, **On hold** = rules exist but the approved design has no place for it yet, **P2** = after the first release. Numbers from the first plan are kept, so F-numbers in other documents stay valid.

### 4.1 First release

| # | Feature | What it does | Priority |
| --- | --- | --- | --- |
| F1 | Sign in and pair | Email sign-in; one partner creates the couple and shares an invite code or link; the other joins. Codes expire after 7 days and work once. History belongs to the couple. | P0 |
| F2 | Settle schedule | Pick the settle day and time; timezone detected | P0 |
| F3 | Favour menu | Presets plus custom favours; both say yes; either can remove one | P0 |
| F4 | Dream and steps | Name, picture, 4 to 12 steps, counting habits, both agree; the path shows every step and the earliest arrival | P0 |
| F5 | Make a habit | The fill-in sentence, the favour, times a week, reminder, "counts toward the Dream", press and hold, partner's seal | P0 |
| F6 | Check-in | Press and hold, or one tap on **+** in the collapsed list; undo; optional photo | P0 |
| F9 | Settle-up | Shows which habits were kept, the favours that go in the Jar, and the step; both confirm; final after 18 hours | P0 |
| F11 | Referee reminders | The app reminds; partners never have to (section 6) | P0 |
| F12 | The Jar | To do and Done jars; the receiver marks a favour done | P0 |
| F13 | Our weeks | Past weeks with best moments and check-ins | P0 |
| F14 | Settings and account | Schedule, reminder time, notifications, leave couple, delete account (required by the App Store) | P0 |
| F18 | How the week felt | Five feelings plus a best moment; hidden until both have answered | P1 |
| F19 | Habit ideas | Ready-made answers for each blank of the sentence | P1 |
| F21 | Partner activity notifications | Good news only (section 6.2) | P1 |
| F22 | Arriving, and past dreams | A celebration on the last step; each past dream keeps its steps, weeks and best moments | P1 |
| F25 | Dream picture | The couple's own photo, positioned and zoomed in a frame, or a postcard | P1 |
| F29 | Calendar | Tap any date on Today: a month view with both partners' days, a Both / You / Sam switch, and the weeks that earned a step | P1 |
| F30 | Habit details | The sentence, total check-ins, a history grid, this week, weeks kept, and the favour | P1 |
| F31 | Memories | Shake the Done jar to see one past favour | P1 |

### 4.2 On hold

Variant D has no screen for these. They are **not** in the first release unless we design them. The rules from the first plan are in the git history of this file.

| # | Feature | Why it is on hold |
| --- | --- | --- |
| F7 | Partner reactions | Left the home page when it was simplified |
| F8 | Rescue | No place in the design. It cancelled the one weekly favour, which no longer exists, so its backend was removed too; the code is in the git history |
| F16 | Grace Pass | Less needed now that a slower week costs no progress on the Dream |
| F15 | Together Ritual | Shared habits were removed from the home page |
| F17 | Cheers | Left the home page with the partner section |

**Dropped:** F10 (visible pace labels, replaced by "2 of 3 this week") and F20 (same as last week, not needed because habits carry over).

### 4.3 P2: after the first release

F23 share card, F24 home-screen widget, F26 Apple Health / Google Fit check-ins, F27 themed favour packs, F28 Turkish localisation.

---

## 5. App structure

### 5.1 Navigation

| Tab | Purpose |
| --- | --- |
| **Today** | Your habits this week, the dates, and the Dream card. The page the app opens on. |
| **Dream** | The path to the current Dream, what the next step needs, the steps you took, and past dreams |
| **Jar** | The To do and Done jars, and the favour menu |
| **Us** | How the week felt, past weeks, settings |

Opening on top of the tabs: New habit, Calendar, Habit details, New dream, Settle-up, Favour menu.

### 5.2 Today, top to bottom

1. **Header:** both partners' characters (opens Us) and **New habit**.
2. **Dates:** the seven days of this week. Tapping any of them opens the calendar.
3. **Your habits:** all habits **side by side** as large round seals, each with "1 of 3 this week", its name and who you become. Press and hold when done.
   - **Collapse** turns them into a list, each row with a **+** button. **Expand** brings the seals back. The app remembers the choice.
4. **Dream card:** the landscape with the path, both characters at the next step, and one line: "Two good weeks and you both take step 3 to Lisbon."

Today changes in these cases:

| Case | What Today shows |
| --- | --- |
| No habits yet | One seal that starts New habit |
| No partner yet | Your half of each seal, which can be checked in, and "Bring your partner in" in place of the Dream card |
| Waiting for the partner's seal | The habit with "Waiting for Sam's half"; it can't be checked in yet |
| Partner made a habit | "Sam made a promise. Seal your half." above the habits |
| Partner suggested a change | "Sam has an idea" above the habits, opening the answer |
| Settle-up open | "Settle-up is open" above the habits; checking in still works until the week is final |
| No Dream yet | The Dream card invites you both to choose one |

### 5.3 Other screens

| Screen | Contents |
| --- | --- |
| **New habit** | Four blanks (what, when or where, who, favour), read it back, settings (times a week, reminder, counts toward the Dream, favour), press and hold, "Your half is sealed" |
| **Habit done** | The count this week as a ring, "One more to go", the seven days, back to Today, habit details |
| **Calendar** | A month, Both / You / Sam, weeks that earned a step, and what each of you did on the chosen day |
| **Dream** | Path, "2 of 8 steps", earliest arrival, what each partner has left for the next step, receipts for steps taken, how it works. Top left: all your dreams |
| **New dream** | Name and picture, number of steps, habits that count (or make a new one), agree together |
| **Jar** | To do: owed to you, you owe. Done: memory cards and "Shake out a memory". Favour menu: both said yes, waiting for the partner, add your own |
| **Us** | How did this week feel, our weeks, settings |
| **Settle-up** | Habits kept, favours for the Jar, the step, the feeling, confirm |

---

## 6. Notifications: the referee

**Rule 1:** The app only reminds a person about **their own** week. Nobody is ever told that their partner has something left to do.
**Rule 2:** No reminders between 22:00 and 08:00 local time. A reminder that falls in that window waits until 08:00, or is dropped if it is no longer useful. A reminder time the person set on a habit is the exception: it is sent when they asked for it.
**Rule 3:** Each reminder is sent once. Reminders are sent by the server so they are reliable.

### 6.1 Reminders (to yourself)

| Reminder | When | Example message |
| --- | --- | --- |
| Habit | At the habit's own reminder time, if it has one, isn't done today and hasn't reached its target | "After dinner: read 10 pages." |
| Pace | Daily at the person's reminder time (default 19:00), only for a **tight** habit with no reminder of its own and no check-in today | "Morning walk would love today: 2 to go before Sunday." |
| Settle-up open | When settle-up opens | "Settle-up is open. See how your week went." |
| Last call | 2 hours before the week becomes final, if not confirmed | "This week settles in 2 hours." |

### 6.2 From your partner

Needs an answer: made a habit for you to seal, suggested a change to your habit, suggested a Dream or changes to yours, added a favour to approve.

Good news only: sealed your habit, checked in (can be switched off), marked a favour done, answered how the week felt ("Your answers are in"), you both took a step, you both arrived.

**Banned words in all notification and app text:** behind, missed, late, failed, lazy, "still haven't", and any money or gambling words.

---

## 7. Core data (conceptual)

| Entity | Key information |
| --- | --- |
| **Person** | name, email, reminder time, notification settings |
| **Couple** | the two partners, timezone, settle day and time |
| **Invite** | code, created by, expiry, used or not |
| **Favour** | title, preset or custom, who said yes, removed or not |
| **Dream** | name, picture (postcard or photo with position and zoom), number of steps, status (saved / waiting / active / arrived), who agreed, started, arrived |
| **Habit** | owner, what, when or where, who, favour, weekly target, reminder time, counts toward the Dream, who sealed, active from, ended |
| **Habit change** | habit, new target or favour, applies from which week, who sealed |
| **Suggestion** | habit or Dream, from whom, the suggested values, line, sent on, status (open / accepted / answered) |
| **Week** | couple, dates, settle-up opens at, final at, who confirmed, status (open / final), good or not, step number and Dream |
| **Habit week** | habit, week, target and favour **as they were that week**, count, kept or slipped, counted toward the Dream or not |
| **Check-in** | habit, day, optional photo |
| **Jar entry** | favour, owed by, owed to, from which habit and week, status (to do / done), done on, photo, memory |
| **Week feeling** | week, person, feeling, best moment |

---

## 8. Edge cases the product must handle

1. **Partners in different time zones or on a daylight-saving week:** the couple timezone decides the day; a week always has 7 days and settle-up stays at the chosen local time.
2. **Habit sealed mid-week:** that week's target is lowered to the days left; check-ins before the seal don't count.
3. **Double taps and both partners acting at once:** a second check-in on the same day changes nothing; two confirmations at the same moment finalise the week once and take one step.
4. **One partner never opens settle-up:** the week becomes final after 18 hours.
5. **Settle schedule changed mid-week:** the current week keeps its time; the change applies from the next week.
6. **Partner never seals a habit:** it stays waiting, owes nothing and can be taken back. After 7 days without an answer it rests, unless it was started before the partner joined.
7. **Habit ended or changed mid-week:** it still settles this week as it was. A change applies from the next week.
8. **One partner has no counting habit** (ended, or none chosen): the week can't be good, and the Dream tab asks that partner to choose one.
9. **Number of steps changed:** steps already taken stay; earliest arrival is recalculated.
10. **Favour taken off the menu while owed:** what is already in the Jar stays; only future weeks change.
11. **Partner leaves or deletes their account:** the other partner keeps history; the open week ends without favours; the Dream stops; a new invite is needed to play again.
12. **Invite misuse:** expired, used, own invite, or a full couple each give a clear message.
13. **No internet at check-in:** the app never shows a check-in that wasn't saved; it offers a retry.

---

## 9. Build order

### 9.1 What already exists

**M0 is built.** The rules package, the database and the API follow sections 3 and 7. The mobile app has sign-in, pairing, the favour menu and settings; its first-plan game screens are gone, and the new ones come with `design.md`.

| Part | Today | Needs |
| --- | --- | --- |
| `packages/core` | Weeks, habits, pace, settlement per habit, Dreams of 4 to 12 steps | Nothing for the first release |
| Tables | Habits that carry over, offers, weekly snapshots, one Jar entry per habit, feelings, an archive for couples that ended | Notification tokens (M4) |
| API | Make, seal, change and end a habit; check in; agree on a Dream; settle-up; the Jar; leave; delete account | Sending notifications (M4) |
| API `react` | Live | Unused while reactions are on hold. Rescue was removed; its code is in the git history |
| Mobile screens | Sign-in, pairing, favours, settings | `design.md` D0 to D6 |

`docs/superpowers/plans/2026-12-14-pact-mvp-core-loop.md` describes the first plan. Keep it as a record; don't build new work from it.

### 9.2 Milestones

Each milestone should produce a working app that two people can use.

| Milestone | Features | Done when |
| --- | --- | --- |
| **M0 New rules** | Core, database and API for sections 3 and 7 | `feat/core-loop` is merged, and tests cover steps, per-habit favours, sealing and habits that carry over |
| **M1 Pair and dream** | F1, F2, F3, F4, F14, F25 | Two people can pair, approve favours and agree on a Dream with their own picture |
| **M2 Habits and Today** | F5, F6, F19, F30 | A partner makes a habit, the other seals it, and both check in all week from Today |
| **M3 Settle and step** | F9, F12, F18 | A full week ends with favours in the Jar, a feeling from both, and a step when the week was good |
| **M4 Referee** | F11, F21 | Every notification in section 6 arrives once, outside quiet hours |
| **M5 Looking back** | F13, F22, F29, F31 | Calendar, our weeks, past dreams and Jar memories work |
| **Later** | On hold and P2 | After the first release |

**Before building:** ask Claude to turn one milestone at a time into an implementation plan, starting with M0.

---

## 10. How we'll know it works

| Metric | Target |
| --- | --- |
| Partner joins within 48 hours of the invite | > 50% |
| New habits sealed by the partner within 24 hours | > 70% |
| Weeks confirmed by both partners | > 60% of active couples per week |
| Week-4 couple retention (both still settling up) | > 40% |
| Check-ins per person per week | ≥ 3 |
| Reminders followed by a check-in the same day | > 30% |
| Dreams reached that lead to a next Dream | > 50% |

---

## 11. Open questions

1. Can favours pile up? With three habits each, a hard week could add six. Should there be a limit, such as one per person per week?
2. Should Rescue come back as a way to cancel a favour, or stay out?
3. With no deadline, does a Dream lose its pull? Watch how many couples stop halfway, and whether they need a way to set a Dream aside.
4. Is 18 hours the right window before a week becomes final, or should it be "next morning"?
5. Should a couple be able to pause for a holiday? A slower week costs no step, but it still owes favours.
6. Pact as the product name: check App Store and trademark availability.

---

## Sources

- AchieveTogether: market research and concept pick (Dec 14, 2026)
- Duolingo: [Friend Streak product lessons](https://blog.duolingo.com/product-lessons-friend-streak/), [Friends Quests](https://blog.duolingo.com/friends-quests/), [How the streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit); [Lenny's Newsletter: behind the Duolingo streak](https://lennysnewsletter.com/p/behind-the-product-duolingo-streaks)
- Finch: [App Store](https://apps.apple.com/app/1528595748), [Deconstructor of Fun analysis](https://www.deconstructoroffun.com/blog/x0hd2ssr80y5n7gv0w967pg7hwd7tl) (retention figures are third-party estimates), [Slate review](https://slate.com/technology/2026/09/finch-app-self-care-wellness-review.html)
- Agapé: [App Store](https://apps.apple.com/app/id1507907556), [Refinery29 review](https://refinery29.com/en-gb/relationship-wellness-app-agape-review)
- Paired: [App Store](https://apps.apple.com/app/id1469609343), [Unstar review analysis](https://unstar.app/blog/paired-lasting-love-nudge-evergreen-cupla-couples-apps-ranked-2026) (written by a competitor)
- Kyupid: [App Store](https://apps.apple.com/us/app/kyupid/id1554721944)
- Habitica: [FAQ wiki](https://habitica.fandom.com/wiki/FAQ) (community wiki)
- stickK: [Glossary](https://stickk.zendesk.com/hc/en-us/articles/206829887-Glossary-of-Terms), [Wikipedia](https://en.wikipedia.org/wiki/StickK); Beeminder: [Beeminder vs stickK](https://help.beeminder.com/article/49-why-should-i-use-beeminder-over-stickk)
- Habitify: [Pause habits](https://intercom.help/habitify-app/en/articles/11597864-how-to-pause-or-cut-off-your-habits); Todoist: [Vacation mode](https://todoist.com/help/articles/208044525); [Mobbin: study of 859 streak designs](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs.md)
