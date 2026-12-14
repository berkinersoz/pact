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
  opts: { premium?: boolean; timezone?: string } = {},
): Promise<{ a: TestUser; b: TestUser; coupleId: string }> {
  const [a, b] = await Promise.all([makeUser(), makeUser()]);
  const created = await callApi(a.client, 'createCouple', { timezone: opts.timezone ?? 'Europe/London', displayName: 'A' });
  if (created.status !== 200) throw new Error(`createCouple failed: ${JSON.stringify(created.body)}`);
  const coupleId: string = created.body.data.coupleId;
  const inv = await callApi(a.client, 'createInvite');
  if (inv.status !== 200) throw new Error(`createInvite failed: ${JSON.stringify(inv.body)}`);
  const acc = await callApi(b.client, 'acceptInvite', { code: inv.body.data.code, displayName: 'B' });
  if (acc.status !== 200) throw new Error(`acceptInvite failed: ${JSON.stringify(acc.body)}`);
  if (opts.premium) {
    const { error } = await admin.from('couples').update({ is_premium: true }).eq('id', coupleId);
    if (error) throw error;
  }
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

type Couple = { a: TestUser; b: TestUser; coupleId: string };

/** Drafts and signs a pact for `weekStart` (both partners, at `signAt`); returns its id and habit ids. */
export async function addPact(
  c: Couple,
  o: { weekStart: string; signAt: Date | string; forfeitId: string; targetA?: number; targetB?: number },
) {
  let pactId = '';
  for (const [u, title, target] of [[c.a, 'Run', o.targetA ?? 3], [c.b, 'Read', o.targetB ?? 3]] as const) {
    const r = await callApi(u.client, 'saveDraft',
      { weekStart: o.weekStart, habits: [{ title, targetPerWeek: target }], forfeitItemId: o.forfeitId }, { now: o.signAt });
    if (r.status !== 200) throw new Error(`saveDraft failed: ${JSON.stringify(r.body)}`);
    pactId = r.body.data.pactId;
  }
  for (const u of [c.a, c.b]) {
    const r = await callApi(u.client, 'signPact', { pactId }, { now: o.signAt });
    if (r.status !== 200) throw new Error(`signPact failed: ${JSON.stringify(r.body)}`);
  }
  const { data: hs } = await admin.from('habits').select('id, user_id').eq('pact_id', pactId);
  const habitA = hs!.find((h) => h.user_id === c.a.id)!.id as string;
  const habitB = hs!.find((h) => h.user_id === c.b.id)!.id as string;
  return { pactId, habitA, habitB };
}

/** Couple with an ACTIVE pact for the week starting Mon 2027-01-04 (default London couple), signed Sun 2027-01-03.
 *  Each partner gets one habit (`Run` for a, `Read` for b) with the given weekly targets.
 *  With `schedule`, the couple's settle schedule is set first and `weekStart` must match it. */
export async function makeActivePact(
  opts: {
    premium?: boolean; timezone?: string; targetA?: number; targetB?: number;
    schedule?: { weekday: number; time: string }; weekStart?: string;
  } = {},
) {
  const SIGN_AT = new Date('2027-01-03T12:00:00Z');
  const weekStart = opts.weekStart ?? '2027-01-04';
  const c = await makeCouple(opts);
  if (opts.schedule) {
    const r = await callApi(c.a.client, 'setSettleSchedule', opts.schedule);
    if (r.status !== 200) throw new Error(`setSettleSchedule failed: ${JSON.stringify(r.body)}`);
  }
  const { data: items } = await admin.from('forfeit_items').select('id').eq('couple_id', c.coupleId).order('title').limit(1);
  const forfeitId = items![0]!.id as string;
  for (const u of [c.a, c.b]) {
    const r = await callApi(u.client, 'approveForfeit', { itemId: forfeitId });
    if (r.status !== 200) throw new Error(`approveForfeit failed: ${JSON.stringify(r.body)}`);
  }
  const s = await callApi(c.a.client, 'startSeason', { dreamTitle: 'Trip', firstWeekStart: weekStart }, { now: SIGN_AT });
  if (s.status !== 200) throw new Error(`startSeason failed: ${JSON.stringify(s.body)}`);
  const seasonId: string = s.body.data.seasonId;
  const p = await addPact(c, { weekStart, signAt: SIGN_AT, forfeitId, targetA: opts.targetA, targetB: opts.targetB });
  return { ...c, ...p, weekStart, forfeitId, seasonId };
}
