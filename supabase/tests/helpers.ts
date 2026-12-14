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
): Promise<{ status: number; body: any }> {
  const { data } = await client.auth.getSession();
  const res = await fetch(`${env.url}/functions/v1/api`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      apikey: env.anon,
      authorization: `Bearer ${data.session?.access_token ?? ''}`,
    },
    body: JSON.stringify({ action, ...params }),
  });
  const text = await res.text();
  let body: any;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, body };
}
