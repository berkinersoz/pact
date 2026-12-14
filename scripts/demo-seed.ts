/**
 * Demo seed: one command gives a ready-to-play couple on a LOCAL Supabase.
 *
 *   npm run demo:seed
 *
 * Needs the local stack and `npx supabase functions serve api --env-file supabase/functions/.env`
 * with PACT_ALLOW_CLOCK_OVERRIDE=1 (the seed pins the clock to the week's first day to sign the pact).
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
import { localDate, weekDates, weekStartFor, FORFEIT_PRESETS } from '../packages/core/src/index.ts';

const PASSWORD = 'pact-demo-1';
const DREAM = 'Weekend in Bath';
const STAMPS = 6;
const PRESETS_TO_APPROVE = 8;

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
  for (const u of data.users.filter((x) => emails.includes(x.email ?? ''))) {
    // Members cascade from the user, but the couple (and its pacts) would be left behind.
    const { data: m } = await admin.from('members').select('couple_id').eq('user_id', u.id).maybeSingle();
    if (m) await admin.from('couples').delete().eq('id', m.couple_id);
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

async function main() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = new Date();
  const today = localDate(now, tz);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay();

  // Settle-up opens at the next quarter hour plus 15 minutes (23:45 if that would pass midnight).
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(now).map((p) => [p.type, Number(p.value)]),
  ) as { hour: number; minute: number };
  const nowMin = hour2min(parts);
  const minutes = Math.floor(nowMin / 15) * 15 + 15 + 15;
  const clamped = minutes >= 24 * 60;
  const settleMin = clamped ? 23 * 60 + 45 : minutes;
  const settleTime = `${String(Math.floor(settleMin / 60)).padStart(2, '0')}:${String(settleMin % 60).padStart(2, '0')}`;

  await removeExisting(['alex@demo.pact', 'sam@demo.pact']);
  const alex = await makePerson('Alex');
  const sam = await makePerson('Sam');

  const { coupleId } = await api(alex, 'createCouple', { timezone: tz, displayName: 'Alex', schedule: { weekday, time: settleTime } });
  const { code } = await api(alex, 'createInvite');
  await api(sam, 'acceptInvite', { code, displayName: 'Sam' });
  const { error: pErr } = await admin.from('couples').update({ is_premium: true }).eq('id', coupleId);
  if (pErr) throw pErr;

  // Both approve the first few presets.
  const { data: items, error: iErr } = await admin.from('forfeit_items').select('id, title').eq('couple_id', coupleId).eq('is_preset', true);
  if (iErr) throw iErr;
  const ordered = FORFEIT_PRESETS.map((t) => items!.find((i) => i.title === t)).filter((i) => !!i).slice(0, PRESETS_TO_APPROVE) as { id: string; title: string }[];
  for (const item of ordered) for (const p of [alex, sam]) await api(p, 'approveForfeit', { itemId: item.id });

  // The week runs weekStart..today (settle day is today). Sign it "at" the week's first day so the
  // real rules accept 3x/5x targets, activation = weekStart, and earlier days can be ticked.
  const weekStart = weekStartFor(today, weekday);
  const signAt = noonOn(weekStart, tz);
  await api(alex, 'startSeason', { dreamTitle: DREAM, stampsNeeded: STAMPS, firstWeekStart: weekStart }, signAt);

  const plan = [
    { who: alex, forfeit: ordered[0]!, habits: [{ title: 'Gym', targetPerWeek: 3 }, { title: 'Read 20 min', targetPerWeek: 5 }] },
    { who: sam, forfeit: ordered[1]!, habits: [{ title: 'Run', targetPerWeek: 3 }, { title: 'No phone in bed', targetPerWeek: 5 }] },
  ];
  let pactId = '';
  for (const p of plan) {
    ({ pactId } = await api(p.who, 'saveDraft', { weekStart, habits: p.habits, forfeitItemId: p.forfeit.id }, signAt));
  }
  for (const p of plan) await api(p.who, 'signPact', { pactId }, signAt);

  // Check-ins on earlier days (never today, so there is still something to tick in the app).
  const days = weekDates(weekStart).filter((d) => d < today);
  const counts: Record<string, Record<string, number>> = {
    Alex: { Gym: 2, 'Read 20 min': 4 },
    Sam: { Run: 1, 'No phone in bed': 2 },
  };
  const { data: habits, error: hErr } = await admin.from('habits').select('id, title, user_id').eq('pact_id', pactId);
  if (hErr) throw hErr;
  const notes: string[] = [];
  const seeded: Record<string, Record<string, number>> = { Alex: {}, Sam: {} };
  for (const p of plan) {
    for (const [title, n] of Object.entries(counts[p.who.name]!)) {
      const habit = habits!.find((h) => h.user_id === p.who.id && h.title === title)!;
      // Spread over the earlier days, offset per habit so the days differ.
      const picks = days.filter((_, i) => (i + title.length) % days.length < n).slice(0, n);
      const use = picks.length === n ? picks : days.slice(0, n);
      if (use.length < n) notes.push(`${p.who.name} ${title}: only ${use.length} earlier day(s) available this week (wanted ${n}).`);
      for (const d of use) await api(p.who, 'checkIn', { habitId: habit.id, localDate: d });
      seeded[p.who.name]![title] = use.length;
    }
  }

  const { data: pact, error: rErr } = await admin.from('pacts').select('status, settle_opens_at, activation_date').eq('id', pactId).single();
  if (rErr) throw rErr;
  const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' });
  console.log('Demo couple ready.');
  console.log(`  Users      alex@demo.pact, sam@demo.pact  (password: ${PASSWORD}, local demo only)`);
  console.log(`  Couple     ${coupleId}, premium, time zone ${tz}`);
  console.log(`  Dream      ${DREAM}, ${STAMPS} stamps`);
  console.log(`  Pact       ${pact!.status}, week ${weekStart} to ${today}, activation ${pact!.activation_date}`);
  for (const p of plan) {
    const line = p.habits.map((h) => `${h.title} ${seeded[p.who.name]![h.title] ?? 0}/${h.targetPerWeek}`).join(', ');
    console.log(`  ${p.who.name.padEnd(10)} ${line}`);
  }
  console.log(`  Settle-up  opens ${fmt.format(new Date(pact!.settle_opens_at))} (${tz})`);
  if (clamped) console.log('  Note       Settle-up would have been after midnight, so it is set to 23:45.');
  const minsAway = Math.round((new Date(pact!.settle_opens_at).getTime() - Date.now()) / 60_000);
  if (minsAway < 15) {
    console.log(`  WARNING    Settle-up ${minsAway <= 0 ? 'has already opened' : `opens in only ${minsAway} min`}, so there is little or no "before settle" time to play. Re-run earlier in the day, or just play the settle-up flow.`);
  }
  for (const n of notes) console.log(`  Note       ${n}`);
}

function hour2min(p: { hour: number; minute: number }): number {
  return p.hour * 60 + p.minute;
}

main().catch((e) => {
  console.error(String(e?.message ?? e));
  process.exit(1);
});
