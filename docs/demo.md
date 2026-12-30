# Demo mode: a ready couple on an iOS simulator

One command seeds a couple on a local Supabase: habits, a Dream with one step taken and a favour in the
Jar. In a dev build the app offers one-tap sign-in as either partner and a quick partner switch, so one
person can be both sides on one simulator, skipping onboarding.

**The game screens aren't built yet.** Today arrives with D3 in `design.md`, settle-up and the Jar with D4.
Until then the app shows sign-in, pairing, the favour menu and settings, and the seeded week can only be
seen in the database.

The demo accounts are **local-only demo credentials**: `alex@demo.pact` and `sam@demo.pact`, password
`pact-demo-1`. Never seed a real project; the seed refuses non-local Supabase URLs.

## Prerequisites (Mac)

- Node 22.18 or newer (the seed script runs TypeScript natively). The repo has a root `.nvmrc`: run `nvm install && nvm use` (or `fnm use`) from the repo root.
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

3. Create the functions env file and allow the clock override (the seed uses it to play last week).

   ```sh
   cp supabase/functions/.env.example supabase/functions/.env
   ```

   Then open `supabase/functions/.env`, find the commented-out line `# PACT_ALLOW_CLOCK_OVERRIDE=1` and
   uncomment it (remove the leading `# `) so the file contains `PACT_ALLOW_CLOCK_OVERRIDE=1`. Without it
   the seed can't settle last week. Restart step 4 if it was already running.

4. Serve the API in its own terminal and leave it running.

   ```sh
   npx supabase functions serve api --env-file supabase/functions/.env
   ```

5. Seed the demo couple (re-run any time to reset: it deletes and recreates the demo users).

   ```sh
   npm run demo:seed
   ```

   It prints a summary. Alex and Sam have two sealed habits each, the 8-step Dream "Lisbon" with step 1
   taken last week, one favour to do, and a few check-ins this week. The couple uses your Mac's time zone,
   and settle-up opens at 18:00 the day after tomorrow.

6. Create `apps/mobile/.env` with the local URL, the anon key and the demo flag. Print the key with
   `npx supabase status -o env | grep ANON_KEY` (the long `eyJ...` value; plain `npx supabase status`
   lists it as the anon key, next to the newer `sb_publishable_...` key).

   ```sh
   EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key from npx supabase status>
   EXPO_PUBLIC_DEMO=1
   ```

7. Start the app. It opens in Expo Go in the iOS simulator (Expo installs Expo Go on first launch).

   ```sh
   cd apps/mobile && npx expo start --ios
   ```

   Or run `npx expo start` and press `i` in the Expo CLI to open the iOS simulator.

## Using it

- On the sign-in screen tap **Demo: sign in as Alex** (or Sam). Onboarding is skipped.
- Settings has **Demo: switch to Sam** (or Alex): it signs out, signs in as the other partner and
  refreshes the data, so you can act as both sides.
- To start over, run `npm run demo:seed` again, then switch partners or sign in again.

Demo mode only exists in development builds (`__DEV__`, which `expo start` gives you) with
`EXPO_PUBLIC_DEMO=1` set (restart Expo with `-c` after changing `.env`). Release builds compile the demo
code out even if the flag is set; with the flag off nothing demo-related renders.
