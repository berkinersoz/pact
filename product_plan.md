# Pact: Product Plan

**Product:** Pact (working name), by AchieveTogether
**Pitch:** "Bet on each other." A weekly game for couples. Each partner commits to their own habits, both agree on a playful favour as the forfeit for missing, and together they earn a real reward. The app is the referee, so neither partner has to nag.
**Based on:** "AchieveTogether: market research and concept pick" (Dec 14, 2026) and new research into the apps it names (sources at the end).
**Visual and UX design:** out of scope here. It goes in a separate `design.md`. This document defines **what** the app does, not how it looks.

---

## 1. Scope

**In this plan:** the Pact product. The weekly game loop, its features, the main page structure, the core rules, notifications, and the data the app needs.

**Not in this plan:**
- Paywall, subscriptions, free trial, premium tiers (every couple gets every feature for now)
- Onboarding flow (no intro slides, quiz or tutorial). Sign-in and pairing are kept only as plain functional steps, because the game needs two people.
- Visual design (colours, typography, illustrations, animations)
- AI coach, Apple Health / Google Fit auto check-ins, themed forfeit packs, localisation, web checkout

---

## 2. What other apps teach us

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
6. **Finish lines fight churn.** Seasons with a real reward give a reason to start again, which matters given the roughly 72% year-one cancellation rate in subscription apps.
7. **Reminders must actually arrive.** The top Paired complaint is notifications that stop working.

---

## 3. Core concept

### 3.1 The weekly loop

| Moment | What happens | Who |
| --- | --- | --- |
| **Set the pact** (start of week, about 3 minutes) | Each partner picks 1 to 3 habits with a weekly target, plus one optional shared ritual. Each picks a forfeit from the menu they both approved. Both sign. | Both |
| **During the week** | One tap to check in, optional photo. The partner can react or cheer. The app shows each habit's pace and sends reminders. | Each partner; the app referees |
| **Rescue** | If your partner is falling short, you can do an act of care for them. It cancels their forfeit, and they owe you a rescue back. | Partner |
| **Grace Pass** | If life happens (sick, travelling), ask your partner to excuse one habit this week. Once per season. | Partner grants it |
| **Settle-up** (the couple's chosen day and time) | The reveal shows who delivered, who was rescued, and who owes a forfeit. Both answer one reflection question. A week where both delivered earns a stamp. | Both |
| **Season** (8 weeks) | Stamps fill toward the Dream, a real reward chosen together. Enough stamps and they've earned it; then a new season starts. | Both |

### 3.2 Core rules

**Couple**
- Exactly two partners. A person belongs to one couple at a time.
- The couple has one timezone. All "days" and "weeks" are measured in it.
- The couple picks a **settle day and time** (default Sunday 18:00). Either partner can change it; a change applies from the next pact.

**Week and pact**
- A pact week is the 7 days ending on the settle day.
- Each partner sets **1 to 3 personal habits**. Each habit has a title (up to 40 characters) and a **weekly target of 1 to 7** times.
- A pact can include **at most one Together Ritual** (a shared habit, for example "phone-free dinner 3x"). It does not use a personal habit slot.
- Each partner picks **one forfeit** for this week from the approved menu.
- The pact starts when **both have signed**. Any change after one partner signs removes both signatures.
- Starting mid-week is allowed, but a target can't exceed the days left.
- There is no week without a settle-up: every signed pact ends with one.

**Check-ins**
- One check-in per habit per day, with an optional photo. Checking in twice the same day does nothing.
- You can check in for today or an earlier day of the current week (to catch up on a missed tap), but never for a future day.
- You can undo a check-in until the week finalises.
- **Ritual:** each partner checks in for themselves; a day counts only when **both** checked in that day.

**Outcomes at settle-up**
- A partner **delivered** if every one of their habits (including the ritual) reached its target.
- A partner who did not deliver **owes** their forfeit, unless they were **rescued**.
- A rescued partner owes no forfeit, but now owes their partner one rescue.
- A **stamp** is earned only when both partners delivered. A habit excused by a Grace Pass counts as met; a rescued week earns no stamp.

**Rescue**
- Available when the partner's habit is "tight" or "out of reach" (see Pace).
- The rescuer describes an act of care (up to 140 characters, optional photo).
- At most one rescue per partner per week. It only counts if the rescuer delivered their own week; a rescue that wasn't needed is simply recorded.

**Grace Pass**
- A partner asks to excuse one personal habit this week, with a short reason. The other partner grants or declines.
- If granted, that habit counts as met, and the week can still earn a stamp.
- One **granted** pass per partner per season (a declined request doesn't use it up). Not allowed for the ritual, and not after settle-up opens.

**Forfeits**
- A menu of about 30 preset favours (cook dinner, 20-minute massage, partner picks the movie, wash the car…) plus custom ones.
- A forfeit can be used only when **both** partners have approved it. Either can veto it at any time (it disappears from future pacts).
- Forfeits are favours: never money, never punishment, never humiliation. No gambling words in the app.
- An owed forfeit stays in the **Forfeit Jar** until the receiver marks it **served** (optional photo).

**Settle-up**
- Opens at the settle time on the settle day.
- Each partner taps "Settle up" to see the reveal and confirm. When both confirm, the week is final.
- If someone doesn't confirm, the week finalises automatically **18 hours** after settle-up opens.
- Check-ins are locked once the week is final.

**Season and Dream**
- A season is **8 consecutive pact weeks**. The couple names a Dream (a real reward) and chooses how many stamps it needs (**4 to 8, default 6**).
- When the stamps are reached the Dream is **earned**; if it becomes impossible to reach, it's **missed**. Either way, the couple sees a recap and starts a new season.
- One active season at a time.

**Pace** (per habit, recalculated every day)
- **Done:** target reached.
- **On track:** more days left than check-ins still needed.
- **Tight:** exactly as many days left as check-ins still needed. Every day counts.
- **Out of reach:** more check-ins needed than days left.

---

## 4. Features

Priority: **P0** = needed for the game to work, **P1** = strongly backed by the research and planned for the first release, **P2** = after the first release.

### 4.1 P0: the core game

| # | Feature | What it does | Research basis |
| --- | --- | --- | --- |
| F1 | Sign in and pair | Email sign-in; one partner creates the couple and shares an invite code/link; the other joins. Codes expire after 7 days and work once. | Every couples app needs pairing; Paired reviewers complain about re-pairing losing history, so history belongs to the couple |
| F2 | Settle schedule | Pick settle day and time; timezone detected | Gives the couple a standing weekly "date" (Duolingo Friends Quests are weekly) |
| F3 | Forfeit menu | Presets plus custom forfeits; both approve; either vetoes | Kyupid coupons show favours are fun; consent keeps it safe |
| F4 | Dream and season | Name the Dream, choose stamps needed, see stamps fill | Finish lines fight churn; a real reward instead of Finch-style currency |
| F5 | Weekly pact setup | Habits, targets, forfeit, sign | stickK: commitment made in advance |
| F6 | Check-in | One tap, optional photo proof, undo | Check-in must be the fastest action in the app |
| F7 | Partner reactions | React to a partner's check-in with one of 5 emoji | Finch/Duolingo high-fives: small warm feedback |
| F8 | Rescue | Cancel your partner's forfeit with an act of care; they owe you one | The "Cover Me" concept; replaces Habitica's punishing damage |
| F9 | Settle-up reveal | Shows each partner's outcome, the forfeit owed, and the stamp; both confirm; auto-finalises after 18 h | Agapé-style reveal moment |
| F10 | Pace indicator | Each habit shows Done / On track / Tight / Out of reach | A softer alternative to "don't break the chain" (Loop, Streaks) |
| F11 | Referee reminders | The app reminds; partners never have to (rules in section 6) | The top Paired complaint is unreliable notifications; stickK shows a referee matters |
| F12 | Forfeit Jar | "You owe" and "Owed to you" lists; receiver marks served | Kyupid's redeem-and-honour flow |
| F13 | History | Past weeks with outcomes, check-ins and photos | Paired users hate losing history |
| F14 | Settings and account | Schedule, reminder time, notification switches, leave couple, delete account (required by the App Store) | Store requirement |

### 4.2 P1: features from the research that set Pact apart

| # | Feature | What it does | Research basis |
| --- | --- | --- | --- |
| F15 | **Together Ritual** | One optional shared habit per week; a day counts only when both check in. Counts toward both partners' outcome. | Research doc "Rituals" concept; the UCL couples study (partners who change together succeed far more often) |
| F16 | **Grace Pass** | Once per season, the partner excuses one habit for the week | Duolingo streak freeze, Habitify skip, Todoist vacation mode, made limited and social |
| F17 | **Cheers** | Send one of 12 preset positive messages, once per day. No free text, so it can't become nagging. | Duolingo nudges, made positive-only to solve the nagging problem |
| F18 | **Weekly reflection** | One question at settle-up ("What was the best moment of our week?"); answers hidden until both answer | Agapé's hidden-until-both reveal; brings the "talk" value of Paired into an action app |
| F19 | **Habit templates** | About 24 ready-made habits with suggested targets in 6 groups: Move, Mind, Sleep, Screen, Home, Together | Keeps setup under 3 minutes; the lukewarm partner needs low effort |
| F20 | **Same as last week** | One tap copies last week's habits and forfeit (targets lowered to fit if starting mid-week) | Weekly setup cost is the biggest risk to the weekly loop |
| F21 | **Partner activity notifications** | Partner checked in, reacted, cheered, rescued you, signed the pact, served a forfeit, answered the reflection | Agapé's "answers are in" notification; Kyupid's "coupon redeemed" notification |
| F22 | **Season recap** | At season end: stamps, check-ins each, best week, rescues given, forfeits served, then "Start a new season" | Year-in-review style moments keep the second season going |

### 4.3 P2: after the first release

| # | Feature | Why later |
| --- | --- | --- |
| F23 | Share card (export a served forfeit or season result as an image) | Viral loop from the research doc; needs the core to be loved first |
| F24 | Home-screen widget (this week's pace for both) | Finch shows widgets drive returns; native work per platform |
| F25 | Dream photo and countdown | Nice emotional touch, not needed to play |
| F26 | Apple Health / Google Fit auto check-ins | Large integration effort |
| F27 | Themed forfeit packs (fitness, new parents, Ramadan, opt-in 17+) | Content work; tied to later monetisation |
| F28 | Turkish localisation | After product fit in US/UK |

---

## 5. App structure

### 5.1 Navigation

Four tabs plus a few flows that open on top of them:

| Tab | Purpose |
| --- | --- |
| **Home ("This Week")** | Everything about the current week. The page the app opens on. |
| **Dream** | Current season, stamps, Dream, past seasons and recaps |
| **Jar** | Forfeit Jar and the forfeit menu |
| **Us** | History of past weeks, couple settings, account |

Flows that open on top: Pact setup, Check-in (with optional photo), Rescue, Grace Pass request/answer, Settle-up reveal, Season recap, Invite/pairing.

### 5.2 Main page (Home / "This Week"): structure

Home changes with the **week state**. Sections are listed top to bottom in order of importance. Content only; layout and visuals go in `design.md`.

**Always at the top: week header**
- Week dates and "settles {day} at {time}" with time remaining
- Season progress in one line: "Week 3 of 8 · 2/6 stamps · {Dream}"

**State A: no pact for this week**
- Main action: "Set this week's pact"
- If one partner has started: "{Partner} has added their habits. Your turn."
- Last week's result in one line, with a link to the settle-up reveal

**State B: pact drafted, not signed by both**
- My habits and forfeit (editable)
- Partner's habits and forfeit (read only)
- Main action: "Sign the pact"; after I sign, "Waiting for {partner} to sign"

**State C: pact active (most of the week).** This is the core screen:
1. **My habits:** each with title, "count / target", pace, and the check-in button (today's check-in state). Secondary actions: add photo, undo, ask for a Grace Pass.
2. **Together Ritual** (if set): count of shared days / target, today's status for me and my partner, check-in button.
3. **Partner's habits:** each with "count / target" and pace. Actions: react to the latest check-in, send a cheer (once a day), and "Rescue {partner}" when one of their habits is tight or out of reach.
4. **What's at stake:** my forfeit and my partner's forfeit for this week.
5. **Activity:** latest few events this week (check-ins, reactions, cheers, rescues, grace).

**State D: settle-up open**
- Main action: "Settle up" (opens the reveal)
- "{Partner} has settled" / "Waiting for {partner}"
- Time left before it finalises automatically
- Check-ins still allowed until it is final (for a late tap)

**State E: week final, next pact not set**
- The outcome in one line (stamp earned or not, who owes what)
- Main action: "Set next week's pact" (State A for the new week)

**Priority on the page:** the check-in button is the most important action in States B to D. No other action may take more taps.

### 5.3 Other screens: content

| Screen | Contents |
| --- | --- |
| **Pact setup** | My habits (add from template or write my own, target), "Same as last week", optional Together Ritual, my forfeit (from approved menu), partner's draft (read only), sign |
| **Settle-up reveal** | My outcome, partner's outcome (delivered / rescued / owes {forfeit}), the stamp, the reflection question and both answers once both have answered, confirm |
| **Dream** | Dream title, stamps / needed, one slot per week of the season, weeks left, "still possible" or not, past seasons with recap |
| **Season recap** | Stamps, check-ins each, best week, rescues each, forfeits served each, start a new season (new Dream, stamps needed) |
| **Jar** | "You owe", "Owed to you" (forfeit, week, status, mark served with optional photo), forfeit menu (approve, veto, add custom) |
| **Us** | Past weeks (each with outcomes, habits, check-ins, photos), settle schedule, reminder time, notification switches, leave couple, delete account |
| **Pairing** | Create couple (my name) → invite code + share link; or enter a code |

---

## 6. Notifications: the referee

**Rule 1:** The app only reminds a person about **their own** week. Nobody is ever told that their partner is behind or missed something.
**Rule 2:** No reminders between 22:00 and 08:00 local time. A reminder that falls in that window waits until 08:00, or is dropped if no longer useful.
**Rule 3:** Each reminder is sent once. Reminders are sent by the server so they are reliable.

### 6.1 Reminders (to yourself)

| Reminder | When | Example message |
| --- | --- | --- |
| Pact time | Settle day, 1 hour after settle-up opens, if next week has no pact | "New week, new pact. It takes 3 minutes." |
| Pace | Daily at the person's reminder time (default 19:00), only if one of their habits is **tight** and not checked in today | "Gym needs you today: 2 to go before Sunday." |
| Settle-up open | When settle-up opens | "Settle-up is open. See how your week went." |
| Last call | 2 hours before auto-finalise, if not confirmed | "This week settles in 2 hours." |
| Grace answer due | When the partner asks for a Grace Pass | "{Partner} asked for a grace pass on Gym." |

### 6.2 Partner activity (good news only)

Partner checked in (can be switched off), reacted, cheered, rescued you, signed the pact, served a forfeit, answered the reflection ("Your answers are in"), granted or declined your Grace Pass.

**Banned words in all notification and cheer text:** behind, missed, late, failed, lazy, "still haven't", and any money or gambling words.

---

## 7. Core data (conceptual)

Entities the app needs, independent of technology:

| Entity | Key information |
| --- | --- |
| **Person** | name, email, reminder time, notification settings |
| **Couple** | the two partners, timezone, settle day and time |
| **Invite** | code, created by, expiry, used or not |
| **Forfeit** | title, preset or custom, who approved it, vetoed or not |
| **Season** | Dream title, stamps needed, first week, status (active / earned / missed) |
| **Pact** (one week) | season, week dates, status (draft / active / final), who signed, settle-up opens at, auto-finalise at, who confirmed, stamp earned |
| **Commitment** | pact, person, chosen forfeit |
| **Habit** | pact, owner, title, weekly target, type (personal / ritual) |
| **Check-in** | habit, person, day, optional photo |
| **Reaction** | check-in, emoji |
| **Cheer** | from, to, message, day |
| **Rescue** | pact, rescuer, rescued, act of care, optional photo, result (applied / not needed / void) |
| **Rescue debt** | who owes a rescue to whom, repaid or not |
| **Grace Pass** | habit, requested by, reason, status (pending / granted / declined) |
| **Week result** | pact, person, outcome (delivered / rescued / owes), forfeit, served or not, served photo |
| **Reflection** | pact, question, each partner's answer |

---

## 8. Edge cases the product must handle

1. **Partners in different time zones or on a daylight-saving week:** the couple timezone decides the day; a week always has 7 days and settle-up stays at the chosen local time.
2. **Starting mid-week:** targets above the days left are not allowed; check-ins before the pact started don't count.
3. **Double taps and both partners acting at once:** a second check-in the same day changes nothing; two confirmations at the same moment finalise the week once.
4. **One partner never opens settle-up:** the week finalises automatically after 18 hours.
5. **Settle schedule changed mid-week:** the current week keeps its time; the change applies from the next pact.
6. **Ritual undone by one partner:** that day stops counting for both.
7. **Grace granted late:** not allowed after settle-up opens.
8. **Partner leaves or deletes their account:** the other partner keeps history; the active pact ends without forfeits; a new invite is needed to play again.
9. **Invite misuse:** expired, used, own invite, or a full couple each give a clear message.
10. **No internet at check-in:** the app never shows a tick that wasn't saved; it offers a retry.

---

## 9. Build order (for building with Claude later)

Each milestone should produce a working app that two people can use.

| Milestone | Features | Done when |
| --- | --- | --- |
| **M1 Pair and set up** | F1, F2, F3, F4, F14 | Two people can pair, set a settle time, approve forfeits and name a Dream |
| **M2 The week** | F5, F6, F7, F10, F13 | A couple can sign a pact, check in all week, react, and see pace |
| **M3 Settle and season** | F8, F9, F12 | A full week ends with rescue, reveal, auto-finalise, stamps and the Jar; an 8-week season ends earned or missed |
| **M4 Referee** | F11, F21 | All reminders and partner notifications from section 6 arrive once, outside quiet hours |
| **M5 Lighter weeks** | F19, F20, F16 | Setup takes under 3 minutes with templates and "same as last week"; Grace Pass works |
| **M6 Together** | F15, F17, F18, F22 | Ritual, cheers, reflection and season recap work |
| **Later** | F23 to F28 | After the first release |

**Before building:** write `design.md` (UI/UX), then ask Claude to turn one milestone at a time into an implementation plan.

---

## 10. How we'll know it works

| Metric | Target |
| --- | --- |
| Partner joins within 48 hours of the invite | > 50% |
| Weekly loop completion (pact signed **and** settled) | > 60% of active couples per week |
| Week-4 couple retention (both still settling up) | > 40% |
| Check-ins per person per week | ≥ 3 |
| Pace reminders followed by a check-in the same day | > 30% |
| Seasons that end with "Start a new season" | > 50% |

---

## 11. Open questions

1. Should a rescued week earn a stamp? (Currently: no, only when both delivered or were graced. Test with couples.)
2. Is 18 hours the right auto-finalise window, or should it be "next morning"?
3. Should photo proof ever be required, or always optional? (Currently: always optional, to keep trust.)
4. Should couples be able to pause a season (holiday) instead of using Grace Passes?
5. Pact as the product name: check App Store and trademark availability.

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
