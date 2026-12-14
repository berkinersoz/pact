import { z } from 'zod';
import { actions } from './actions/index.ts';
import * as finalizeDue from './actions/finalizeDue.ts';
import { db, loadContext, now } from './db.ts';
import { ApiError } from './errors.ts';

const envelope = z.object({ action: z.string() }).loose();

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fail(e: ApiError): Response {
  return json(e.status, { ok: false, code: e.code, message: e.message });
}

function bearer(req: Request): string {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new ApiError('unauthenticated', 401, 'Sign in first.');
  return token;
}

const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

/** Constant-time check that `token` is the service-role key (hashes first, so lengths leak nothing). */
async function isServiceKey(token: string): Promise<boolean> {
  if (!SERVICE_KEY) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(token)),
    crypto.subtle.digest('SHA-256', enc.encode(SERVICE_KEY)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

async function authenticate(token: string): Promise<string> {
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new ApiError('unauthenticated', 401, 'Sign in first.');
  return data.user.id;
}

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST') throw new ApiError('invalid_input', 400, 'Use POST.');
  const token = bearer(req);
  const service = await isServiceKey(token);
  const userId = service ? null : await authenticate(token);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError('invalid_input', 400, 'Body must be JSON.');
  }
  const env = envelope.safeParse(raw);
  if (!env.success) throw new ApiError('invalid_input', 400, 'Missing action.');
  const { action: name, ...rest } = env.data;

  // The service-role key (the cron job) may call finalizeDue and nothing else;
  // users may never call it.
  if (service) {
    if (name !== 'finalizeDue') throw new ApiError('unauthenticated', 401, 'Sign in first.');
    const params = finalizeDue.schema.safeParse(rest);
    if (!params.success) throw new ApiError('invalid_input', 400, 'finalizeDue takes no parameters.');
    return json(200, { ok: true, data: await finalizeDue.handler(now(req)) });
  }
  if (name === 'finalizeDue') throw new ApiError('unauthenticated', 403, 'Only the scheduler can do that.');
  const action = Object.hasOwn(actions, name) ? actions[name] : undefined;
  if (!action) throw new ApiError('invalid_input', 400, `Unknown action: ${name}`);

  const params = action.schema.safeParse(rest);
  if (!params.success) {
    throw new ApiError('invalid_input', 400, params.error.issues.map((i) => i.message).join('; '));
  }

  const ctx = await loadContext(userId!, now(req));
  const data = await action.handler(ctx, params.data);
  return json(200, { ok: true, data: data ?? null });
}

Deno.serve(async (req) => {
  try {
    return await handle(req);
  } catch (e) {
    if (e instanceof ApiError) return fail(e);
    console.error(e);
    return json(500, { ok: false, code: 'internal', message: 'Something went wrong.' });
  }
});
