import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Env = { url: string; anon: string; service: string };

function loadEnv(): Env {
  const { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_SERVICE_ROLE_KEY) {
    return { url: SUPABASE_URL, anon: SUPABASE_ANON_KEY, service: SUPABASE_SERVICE_ROLE_KEY };
  }
  const out = execSync('npx supabase status -o json', { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' });
  const s = JSON.parse(out.slice(out.indexOf('{')));
  return {
    url: s.API_URL ?? 'http://127.0.0.1:54321',
    anon: s.ANON_KEY,
    service: s.SERVICE_ROLE_KEY,
  };
}

export const env = loadEnv();
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export const admin: SupabaseClient = createClient(env.url, env.service, opts);

export type TestUser = { id: string; client: SupabaseClient };

export async function makeUser(email?: string): Promise<TestUser> {
  const addr = email ?? `u-${randomUUID()}@test.local`;
  const password = `pw-${randomUUID()}`;
  const { data, error } = await admin.auth.admin.createUser({ email: addr, password, email_confirm: true });
  if (error || !data.user) throw error ?? new Error('createUser failed');
  const client = createClient(env.url, env.anon, opts);
  const { error: signInError } = await client.auth.signInWithPassword({ email: addr, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

export async function callApi(
  client: SupabaseClient,
  action: string,
  params: object = {},
  opts: { now?: Date | string } = {},
): Promise<{ status: number; body: any }> {
  const { data } = await client.auth.getSession();
  const res = await fetch(`${env.url}/functions/v1/api`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: env.anon,
      authorization: `Bearer ${data.session?.access_token ?? ''}`,
      ...(opts.now ? { 'x-pact-now': new Date(opts.now).toISOString() } : {}),
    },
    body: JSON.stringify({ action, ...params }),
  });
  const text = await res.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, body };
}

export async function makeCouple(
  opts: { timezone?: string } = {},
): Promise<{ a: TestUser; b: TestUser; coupleId: string }> {
  const [a, b] = await Promise.all([makeUser(), makeUser()]);
  const created = await callApi(a.client, 'createCouple', { timezone: opts.timezone ?? 'Europe/London', displayName: 'A' });
  if (created.status !== 200) throw new Error(`createCouple failed: ${JSON.stringify(created.body)}`);
  const coupleId: string = created.body.data.coupleId;
  const inv = await callApi(a.client, 'createInvite');
  if (inv.status !== 200) throw new Error(`createInvite failed: ${JSON.stringify(inv.body)}`);
  const acc = await callApi(b.client, 'acceptInvite', { code: inv.body.data.code, displayName: 'B' });
  if (acc.status !== 200) throw new Error(`acceptInvite failed: ${JSON.stringify(acc.body)}`);
  return { a, b, coupleId };
}

/** Calls the API with the service-role key (as the cron job does). */
export async function callService(
  action: string,
  params: object = {},
  opts: { now?: Date | string } = {},
): Promise<{ status: number; body: any }> {
  const res = await fetch(`${env.url}/functions/v1/api`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: env.anon,
      authorization: `Bearer ${env.service}`,
      ...(opts.now ? { 'x-pact-now': new Date(opts.now).toISOString() } : {}),
    },
    body: JSON.stringify({ action, ...params }),
  });
  const text = await res.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, body };
}

export type Couple = { a: TestUser; b: TestUser; coupleId: string };

/** Calls the API and returns `data`; throws with the whole answer when it isn't a 200. */
export async function ok(client: SupabaseClient, action: string, params: object = {}, now?: Date | string): Promise<any> {
  const r = await callApi(client, action, params, { now });
  if (r.status !== 200) throw new Error(`${action} failed: ${r.status} ${JSON.stringify(r.body)}`);
  return r.body.data;
}

/** Calls the API and returns `[status, code]`, for asserting on refusals. */
export async function refused(client: SupabaseClient, action: string, params: object = {}, now?: Date | string) {
  const r = await callApi(client, action, params, { now });
  return [r.status, r.body.code];
}

/** Fails on a database error, else returns the rows. */
export async function rows<T = any>(q: PromiseLike<{ data: T[] | null; error: any }>): Promise<T[]> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
}

/** A favour from the couple's menu, not approved by anyone. */
export async function menuFavour(coupleId: string, n = 0): Promise<{ id: string; title: string }> {
  return (await rows(admin.from('favours').select('id, title').eq('couple_id', coupleId).order('title')))[n];
}

/** Mon 2027-01-04 09:00 in London: the first morning of week W1 (01-04 to 01-10, settle Sunday 18:00). */
export const MON = '2027-01-04T09:00:00Z';

/** Someone who has set up Pact but whose partner hasn't joined yet. */
export async function makeSolo(opts: { timezone?: string } = {}): Promise<{ a: TestUser; coupleId: string }> {
  const a = await makeUser();
  const { coupleId } = await ok(a.client, 'createCouple', { timezone: opts.timezone ?? 'Europe/London', displayName: 'A' });
  return { a, coupleId };
}

/** Creates a habit through the API: 'run' at noon, 3 times a week, unless `over` says otherwise. */
export async function makeHabit(u: TestUser, over: object = {}, at: Date | string = MON) {
  return await ok(u.client, 'createHabit', { what: 'run', cue: 'at noon', identity: 'a runner', target: 3, ...over }, at) as
    { habitId: string; offerId: string | null; status: 'active' | 'waiting' };
}

export type WeekRow = {
  id: string; week_start: string; status: string; good: boolean | null; step_number: number | null; dream_id: string | null;
  settle_opens_at: string; finalize_at: string; confirmed_by: string[]; revision: number;
};

/** The couple's weeks, oldest first. */
export const weeksOf = (coupleId: string): Promise<WeekRow[]> =>
  rows(admin.from('weeks').select('*').eq('couple_id', coupleId).order('week_start'));

/** A habit's weekly snapshots, oldest first, as `{ week: 'YYYY-MM-DD', target, ... }`. */
export async function snapshots(habitId: string) {
  const data = await rows(admin.from('habit_weeks')
    .select('first_day, target, favour_id, counts_toward_dream, count, kept, weeks!inner(week_start)').eq('habit_id', habitId));
  return data
    .map(({ weeks, ...r }) => ({ week: weeks.week_start as string, ...r }))
    .sort((x, y) => x.week.localeCompare(y.week));
}

/** A habit made by `owner` and sealed by `partner` at the same instant. */
export async function makeSealedHabit(owner: TestUser, partner: TestUser, over: object = {}, at: Date | string = MON): Promise<string> {
  const h = await makeHabit(owner, { favour: { title: 'Tea in bed' }, countsTowardDream: true, ...over }, at);
  await ok(partner.client, 'sealHabit', { habitId: h.habitId, offerId: h.offerId }, at);
  return h.habitId;
}

/** The open offer on a habit, or undefined. */
export async function openOffer(habitId: string) {
  return (await rows(admin.from('habit_offers').select('*').eq('habit_id', habitId).eq('status', 'open')))[0];
}

export async function habitRow(habitId: string) {
  return (await rows(admin.from('habits').select('*').eq('id', habitId)))[0];
}

/** Adds a partner to someone on their own. */
export async function joinPartner(a: TestUser, at: Date | string = MON, b?: TestUser): Promise<TestUser> {
  const partner = b ?? await makeUser();
  const { code } = await ok(a.client, 'createInvite', {}, at);
  await ok(partner.client, 'acceptInvite', { code, displayName: 'B' }, at);
  return partner;
}

/** Puts a small photo in storage. */
export async function upload(path: string) {
  const { error } = await admin.storage.from('proofs').upload(path, new Blob(['x'], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
  if (error) throw error;
}

/** Whether this client can download a photo. */
export async function canSee(client: SupabaseClient, path: string): Promise<boolean> {
  const { data, error } = await client.storage.from('proofs').download(path);
  return !error && !!data;
}

/** A Dream saved and sent by `a` and agreed by `b` at the same instant. */
export async function makeDream(a: TestUser, b: TestUser, over: object = {}, at: Date | string = MON): Promise<string> {
  const { dreamId } = await ok(a.client, 'saveDream', { name: 'Lisbon', ...over }, at);
  const d = await dreamRow(dreamId);
  const { offerId } = await ok(a.client, 'sendDreamOffer', {
    dreamId, seenOfferId: null, name: d.name, steps: d.steps, picture: { kind: 'postcard', postcard: d.postcard },
  }, at);
  await ok(b.client, 'agreeDream', { dreamId, offerId }, at);
  return dreamId;
}

export async function dreamRow(dreamId: string) {
  return (await rows(admin.from('dreams').select('*').eq('id', dreamId)))[0];
}

/** Final good weeks before 2027 that each earned a step for the Dream. */
export async function plantSteps(coupleId: string, dreamId: string, count: number) {
  for (let i = 1; i <= count; i++) {
    const start = new Date(Date.parse('2026-12-28T00:00:00Z') - i * 7 * 86_400_000).toISOString().slice(0, 10);
    await rows(admin.from('weeks').insert({
      couple_id: coupleId, week_start: start, settle_opens_at: `${start}T18:00:00Z`, finalize_at: `${start}T18:00:00Z`,
      status: 'final', good: true, dream_id: dreamId, step_number: count - i + 1,
    }).select('id'));
  }
}
