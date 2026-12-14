# Demo mode: play the weekly loop on an iOS simulator

One command seeds a ready-to-play couple on a local Supabase. In a dev build the app offers one-tap
sign-in as either partner and a quick partner switch, so one person can play both sides on one simulator
(pact, check-ins, rescue, settle-up, Dream stamp), skipping onboarding.

The demo accounts are **local-only demo credentials**: `alex@demo.pact` and `sam@demo.pact`, password
`pact-demo-1`. Never seed a real project; the seed refuses non-local Supabase URLs.

## Prerequisites (Mac)

- Node 22 (22.18 or newer; the seed script runs TypeScript natively)
- Docker Desktop, running
- Xcode with an iOS simulator installed (open Xcode once so it finishes setup)

On a Mac none of the container workarounds used during development (image retagging, patched CA
trust for the edge runtime) are needed: the stock tooling just works.

## Steps

All commands from the repo root unless stated.

1. Install dependencies.

   ```sh
   npm install
   ```

2. Start local Supabase (first run pulls images; takes a few minutes).

   ```sh
   npx supabase start
   ```

3. Create the functions env file and allow the clock override (the seed uses it to sign the pact as of
   the week's first day).

   ```sh
   cp supabase/functions/.env.example supabase/functions/.env
   ```

   Then edit `supabase/functions/.env` and uncomment / set `PACT_ALLOW_CLOCK_OVERRIDE=1`.

4. Serve the API in its own terminal and leave it running.

   ```sh
   npx supabase functions serve api --env-file supabase/functions/.env
   ```

5. Seed the demo couple (re-run any time to reset: it deletes and recreates the demo users).

   ```sh
   npm run demo:seed
   ```

   It prints a summary, including when settle-up opens in your local time (about 15 to 30 minutes after
   seeding; at 23:45 if that would pass midnight). The couple is premium (3 habits, custom forfeits),
   in your Mac's time zone, with an active pact for the current week and a few earlier check-ins.

6. Create `apps/mobile/.env` with the local URL, the anon key and the demo flag. Get the key from
   `npx supabase status` (the `ANON_KEY` / "Publishable" value).

   ```sh
   EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key from npx supabase status>
   EXPO_PUBLIC_DEMO=1
   ```

7. Start the app in the simulator.

   ```sh
   cd apps/mobile && npx expo start --ios
   ```

## Playing it

- On the sign-in screen tap **Demo: sign in as Alex** (or Sam). Onboarding is skipped.
- Tick today's habits, react to your partner's check-ins, and use rescue for missed days.
- Settings has **Demo: switch to Sam** (or Alex): it signs out, signs in as the other partner and
  refreshes the data, so you can act as both sides.
- When the settle-up time printed by the seed passes, tap the settle-up card on the Week tab, then
  confirm as both partners to see the result and the Dream stamp.
- To start over, run `npm run demo:seed` again, then switch partners or sign in again.

Demo mode only exists when `EXPO_PUBLIC_DEMO=1` is set at build time (restart Expo with `-c` after
changing `.env`). With the flag off nothing demo-related renders.
