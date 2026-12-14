import { z } from 'zod';
import { actions } from './actions/index.ts';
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

async function authenticate(req: Request): Promise<string> {
  const token = req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) throw new ApiError('unauthenticated', 401, 'Sign in first.');
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new ApiError('unauthenticated', 401, 'Sign in first.');
  return data.user.id;
}

async function handle(req: Request): Promise<Response> {
  if (req.method !== 'POST') throw new ApiError('invalid_input', 400, 'Use POST.');
  const userId = await authenticate(req);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new ApiError('invalid_input', 400, 'Body must be JSON.');
  }
  const env = envelope.safeParse(raw);
  if (!env.success) throw new ApiError('invalid_input', 400, 'Missing action.');
  const { action: name, ...rest } = env.data;
  const action = Object.hasOwn(actions, name) ? actions[name] : undefined;
  if (!action) throw new ApiError('invalid_input', 400, `Unknown action: ${name}`);

  const params = action.schema.safeParse(rest);
  if (!params.success) {
    throw new ApiError('invalid_input', 400, params.error.issues.map((i) => i.message).join('; '));
  }

  const ctx = await loadContext(userId, now(req));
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
