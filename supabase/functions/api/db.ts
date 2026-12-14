import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ApiError, dbFail } from './errors.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

/** Service-role client: bypasses RLS. Every write goes through here. */
export const db: SupabaseClient = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type Context = {
  userId: string;
  coupleId: string | null;
  partnerId: string | null;
  timezone: string | null;
  isPremium: boolean;
  /** The request's notion of "now" (see `now`). */
  now: Date;
};

/** Context for a couple member; throws not_in_couple for a solo user. */
export type CoupleContext = Context & { coupleId: string; timezone: string };

/** Current instant. Tests may pin it with an ISO `X-Pact-Now` header, honoured only when
 *  env PACT_ALLOW_CLOCK_OVERRIDE=1 (test-only); otherwise the real clock. */
export function now(req: Request): Date {
  if (Deno.env.get('PACT_ALLOW_CLOCK_OVERRIDE') === '1') {
    const h = req.headers.get('x-pact-now');
    if (h) {
      const t = Date.parse(h);
      if (Number.isNaN(t)) throw new ApiError('invalid_input', 400, 'Bad X-Pact-Now header.');
      return new Date(t);
    }
  }
  return new Date();
}

export async function loadContext(userId: string, at: Date = new Date()): Promise<Context> {
  const { data: me, error } = await db.from('members').select('couple_id').eq('user_id', userId).maybeSingle();
  dbFail(error);
  if (!me) return { userId, coupleId: null, partnerId: null, timezone: null, isPremium: false, now: at };
  const coupleId: string = me.couple_id;
  const [couple, partner] = await Promise.all([
    db.from('couples').select('timezone, is_premium').eq('id', coupleId).single(),
    db.from('members').select('user_id').eq('couple_id', coupleId).neq('user_id', userId).maybeSingle(),
  ]);
  dbFail(couple.error);
  dbFail(partner.error);
  return {
    userId,
    coupleId,
    partnerId: partner.data?.user_id ?? null,
    timezone: couple.data!.timezone,
    isPremium: couple.data!.is_premium,
    now: at,
  };
}

export function requireCouple(ctx: Context): CoupleContext {
  if (!ctx.coupleId || !ctx.timezone) throw new ApiError('not_in_couple', 403, 'You are not in a couple yet.');
  return ctx as CoupleContext;
}
