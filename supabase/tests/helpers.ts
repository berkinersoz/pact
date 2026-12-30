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
