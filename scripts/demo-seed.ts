/**
 * Demo seed: one command gives a ready-to-play couple on a LOCAL Supabase.
 *
 *   npm run demo:seed
 *
 * Needs the local stack and `npx supabase functions serve api --env-file supabase/functions/.env`
 * with PACT_ALLOW_CLOCK_OVERRIDE=1 (the seed pins the clock to last week to play it through).
 * Reads SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY from the environment, else from
 * `npx supabase status -o json`.
 *
 * LOCAL-ONLY DEMO CREDENTIALS: alex@demo.pact / sam@demo.pact, password `pact-demo-1`.
 * Never run this against a real project: it deletes and recreates those two users and their couple.
 *
 * Idempotent: the demo users (and the couple they belong to) are deleted and recreated each run.
 * Run with Node 22.18+ (native TypeScript type stripping, no extra tooling).
 */
import { execSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { addWeeks, localDate, weekDates, weekEnd, weekStartFor } from '../packages/core/src/index.ts';

const PASSWORD = 'pact-demo-1';
const DREAM = 'Lisbon';
const SETTLE_TIME = '18:00';

type Env = { url: string; anon: string; service: string };

function loadEnv(): Env {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY) {
    return { url: SUPABASE_URL, anon: SUPABASE_ANON_KEY, service: SUPABASE_SERVICE_ROLE_KEY };
  }
  let out: string;
  try {
    out = execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    throw new Error('Could not read `npx supabase status`. Start the stack with `npx supabase start`, or set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.');
  }
  const s = JSON.parse(out.slice(out.indexOf('{')));
  return { url: SUPABASE_URL ?? s.API_URL ?? 'http://127.0.0.1:54321', anon: SUPABASE_ANON_KEY ?? s.ANON_KEY, service: SUPABASE_SERVICE_ROLE_KEY ?? s.SERVICE_ROLE_KEY };
}

const env = loadEnv();
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];
function isLocalUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (u.protocol === 'http:' || u.protocol === 'https:') && LOCAL_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}
if (!isLocalUrl(env.url)) {
  throw new Error(`Refusing to seed ${env.url}: the demo seed is for a local Supabase only.`);
}
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.url, env.service, opts);

type Person = { name: string; email: string; id: string; client: SupabaseClient };

async function api<T = any>(who: Person, action: string, params: object = {}, now?: Date): Promise<T> {
  const { data } = await who.client.auth.getSession();
  const res = await fetch(`${env.url}/functions/v1/api`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: env.anon,
      authorization: `Bearer ${data.session?.access_token ?? ''}`,
      ...(now ? { 'x-pact-now': now.toISOString() } : {}),
    },
    body: JSON.stringify({ action, ...params }),
  });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || !body.ok) {
    throw new Error(`${action} as ${who.name} failed (${res.status}): ${body.code ?? ''} ${body.message ?? JSON.stringify(body)}`);
  }
  return body.data as T;
}

async function removeExisting(emails: string[]) {
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw error;
  // Their couple, and any archive, goes once nobody belongs to it any more.
  for (const u of data.users.filter((x) => emails.includes(x.email ?? ''))) {
    const { error: dErr } = await admin.auth.admin.deleteUser(u.id);
    if (dErr) throw dErr;
  }
}

async function makePerson(name: string): Promise<Person> {
  const email = `${name.toLowerCase()}@demo.pact`;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (error || !data.user) throw error ?? new Error('createUser failed');
  const client = createClient(env.url, env.anon, opts);
  const { error: sErr } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (sErr) throw sErr;
  return { name, email, id: data.user.id, client };
}

/** Local noon of a yyyy-MM-dd date in `tz`, as an instant (good enough: noon is never near a DST jump). */
function noonOn(date: string, tz: string): Date {
  const guess = new Date(`${date}T12:00:00Z`);
  for (let i = 0; i < 3; i++) {
    if (localDate(guess, tz) === date && hourIn(guess, tz) === 12) return guess;
    guess.setTime(guess.getTime() + (12 - hourIn(guess, tz)) * 3600_000 + (date > localDate(guess, tz) ? 86_400_000 : date < localDate(guess, tz) ? -86_400_000 : 0));
  }
  return guess;
}
function hourIn(d: Date, tz: string): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hourCycle: 'h23' }).format(d));
}

type Plan = { who: Person; partner: Person; what: string; cue: string; identity: string; target: number; favour: string; counts: boolean; lastWeek: number; thisWeek: number };

async function main() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = new Date();
  const today = localDate(now, tz);
  // Settle-up is the day after tomorrow, so this week already has four earlier days to fill in.
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 2) % 7;
  const thisWeek = weekStartFor(today, weekday);
  const lastWeek = addWeeks(thisWeek, -1);
  const start = noonOn(lastWeek, tz);

  await removeExisting(['alex@demo.pact', 'sam@demo.pact']);
  const alex = await makePerson('Alex');
  const sam = await makePerson('Sam');

  const { coupleId } = await api(alex, 'createCouple', { timezone: tz, displayName: 'Alex', schedule: { weekday, time: SETTLE_TIME } }, start);
  const { code } = await api(alex, 'createInvite', {}, start);
  await api(sam, 'acceptInvite', { code, displayName: 'Sam' }, start);

  // Last week: everything that counts is kept, and Sam's reading slips.
  const plans: Plan[] = [
    { who: alex, partner: sam, what: 'Go to the gym', cue: 'before work', identity: 'someone strong', target: 3, favour: 'Breakfast in bed', counts: true, lastWeek: 3, thisWeek: 2 },
    { who: alex, partner: sam, what: 'Read 10 pages', cue: 'after dinner', identity: 'a reader', target: 5, favour: 'A long massage', counts: false, lastWeek: 5, thisWeek: 3 },
    { who: sam, partner: alex, what: 'Go for a run', cue: 'at lunch', identity: 'a runner', target: 3, favour: 'Cook my favourite dinner', counts: true, lastWeek: 4, thisWeek: 1 },
    { who: sam, partner: alex, what: 'No phone in bed', cue: 'after ten', identity: 'a good sleeper', target: 5, favour: 'Pick the film tonight', counts: false, lastWeek: 3, thisWeek: 2 },
  ];
  const habitIds: string[] = [];
  for (const p of plans) {
    const { habitId, offerId } = await api(p.who, 'createHabit', {
      what: p.what, cue: p.cue, identity: p.identity, target: p.target, favour: { title: p.favour }, countsTowardDream: p.counts,
    }, start);
    await api(p.partner, 'sealHabit', { habitId, offerId }, start);
    habitIds.push(habitId);
  }
  const { dreamId } = await api(alex, 'saveDream', { name: DREAM }, start);
  const { offerId } = await api(alex, 'sendDreamOffer', {
    dreamId, seenOfferId: null, name: DREAM, steps: 8, picture: { kind: 'postcard', postcard: 'lisbon' },
  }, start);
  await api(sam, 'agreeDream', { dreamId, offerId }, start);

  const settleDay = noonOn(weekEnd(lastWeek), tz);
  for (const [i, p] of plans.entries()) {
    for (const localDate of weekDates(lastWeek).slice(0, p.lastWeek)) {
      await api(p.who, 'checkIn', { habitId: habitIds[i], localDate }, settleDay);
    }
  }
  const { data: weeks, error } = await admin.from('weeks').select('id, settle_opens_at').eq('couple_id', coupleId).eq('week_start', lastWeek);
  if (error) throw error;
  const settleAt = new Date(weeks[0]!.settle_opens_at);
  await api(alex, 'confirmWeek', { weekId: weeks[0]!.id }, settleAt);
  const { result } = await api(sam, 'confirmWeek', { weekId: weeks[0]!.id }, settleAt);

  // This week: a few check-ins on earlier days, so today is still open.
  const earlier = weekDates(thisWeek).filter((d) => d < today);
  for (const [i, p] of plans.entries()) {
    for (const localDate of earlier.slice(0, p.thisWeek)) await api(p.who, 'checkIn', { habitId: habitIds[i], localDate });
  }

  console.log('Demo couple ready.');
  console.log(`  Users      alex@demo.pact, sam@demo.pact  (password: ${PASSWORD}, local demo only)`);
  console.log(`  Couple     ${coupleId}, time zone ${tz}`);
  console.log(`  Dream      ${DREAM}, step ${result.step.number} of 8`);
  console.log(`  Jar        ${result.jar.length} favour to do`);
  console.log(`  This week  ${thisWeek} to ${weekEnd(thisWeek)}, settle-up at ${SETTLE_TIME} on the last day`);
  for (const p of plans) console.log(`  ${p.who.name.padEnd(10)} ${p.what} ${p.thisWeek}/${p.target}`);
}

main().catch((e) => {
  console.error(String(e?.message ?? e));
  process.exit(1);
});
