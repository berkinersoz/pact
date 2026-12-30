import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { api, ApiFailure } from '../src/api';
import { copy } from '../src/copy';

jest.mock('../src/supabase', () => ({
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key',
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: { access_token: 'user-jwt' } }, error: null })),
    },
  },
}));

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

/** Resolves the ApiFailure a call rejects with; fails the test if it resolves. */
function failure(p: Promise<unknown>): Promise<ApiFailure> {
  return p.then(
    () => { throw new Error('expected api() to reject'); },
    (e: ApiFailure) => e,
  );
}

function reply(status: number, body: unknown) {
  return { ok: status < 400, status, json: async () => body } as Response;
}

test('api() unwraps data on ok', async () => {
  fetchMock.mockResolvedValue(reply(200, { ok: true, data: { coupleId: 'c1' } }));

  await expect(api<{ coupleId: string }>('createCouple', { timezone: 'Europe/London', displayName: 'Sam' }))
    .resolves.toEqual({ coupleId: 'c1' });

  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe('https://test.supabase.co/functions/v1/api');
  expect(init.method).toBe('POST');
  expect(init.headers.authorization).toBe('Bearer user-jwt');
  expect(JSON.parse(init.body)).toEqual({ action: 'createCouple', timezone: 'Europe/London', displayName: 'Sam' });
});

test('api() throws ApiFailure with server code', async () => {
  fetchMock.mockResolvedValue(reply(410, { ok: false, code: 'invite_expired', message: 'That invite has expired.' }));

  const err = await failure(api('acceptInvite', { code: 'ABCDEFGH', displayName: 'Ali' }));
  expect(err).toBeInstanceOf(ApiFailure);
  expect(err.code).toBe('invite_expired');
  expect(err.message).toBe('That invite has expired.');
});

test("api() throws code 'network' when fetch rejects", async () => {
  fetchMock.mockRejectedValue(new TypeError('Network request failed'));

  const err = await failure(api('createInvite'));
  expect(err).toBeInstanceOf(ApiFailure);
  expect(err.code).toBe('network');
});

test("api() throws code 'internal' when the response is not JSON", async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 502, json: async () => { throw new SyntaxError('bad'); } });

  const err = await failure(api('createInvite'));
  expect(err).toBeInstanceOf(ApiFailure);
  expect(err.code).toBe('internal');
});

test("api() throws 'unauthenticated' without calling the server when signed out", async () => {
  const { supabase } = jest.requireMock('../src/supabase');
  supabase.auth.getSession.mockResolvedValueOnce({ data: { session: null }, error: null });

  const err = await failure(api('createInvite'));
  expect(err.code).toBe('unauthenticated');
  expect(fetchMock).not.toHaveBeenCalled();
});

test('params cannot override the action name', async () => {
  fetchMock.mockResolvedValue(reply(200, { ok: true, data: null }));
  await api('createInvite', { action: 'deleteAccount' });
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).action).toBe('createInvite');
});

test('every error the API can answer with has its own words', () => {
  const source = readFileSync(join(__dirname, '../../../supabase/functions/api/errors.ts'), 'utf8');
  const union = source.slice(source.indexOf('export type ErrorCode'), source.indexOf(';'));
  const codes = [...union.matchAll(/'(\w+)'/g)].map((m) => m[1]!);
  expect(codes).toContain('dream_exists');
  const messages = copy.errors as Record<string, string>;
  expect(codes.filter((c) => !messages[c])).toEqual([]);
  for (const text of Object.values(messages)) {
    expect(text).not.toMatch(/\b(behind|missed|late|failed|lazy|still haven't|bet|stake|money|pay)\b/i);
  }
});
