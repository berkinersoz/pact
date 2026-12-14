-- Settle-up: confirmations, the one-shot finaliser, and the hourly cron job.
-- Functions are SECURITY INVOKER (default) and only the service role may run them.

-- Adds the caller to settle_confirmed_by (once) on an active pact of their
-- couple. Returns the confirmations after the update, or null when the pact is
-- not active (or not in the user's couple).
create function confirm_settle(p_pact uuid, p_user uuid) returns uuid[]
language sql set search_path = public as $$
  update pacts p
     set settle_confirmed_by = case when p_user = any (p.settle_confirmed_by) then p.settle_confirmed_by
                                    else array_append(p.settle_confirmed_by, p_user) end
   where p.id = p_pact and p.status = 'active'
     and p.couple_id = (select couple_id from members where user_id = p_user)
  returning p.settle_confirmed_by;
$$;
revoke execute on function confirm_settle(uuid, uuid) from public, anon, authenticated;
grant execute on function confirm_settle(uuid, uuid) to service_role;

-- Applies a settlement computed by the Edge Function (packages/core) in one
-- transaction, exactly once per pact.
--
-- p_payload: {
--   stamp: boolean,
--   results: [{ user_id, outcome, forfeit_item_id }],
--   rescues: [{ id, outcome }],
--   debts_created: [{ owed_by, owed_to, rescue_id }],
--   debts_repaid: [{ debt_id, rescue_id }],
--   -- the snapshot the payload was computed from:
--   checkin_ids: [uuid], rescue_ids: [uuid], open_debt_ids: [uuid]
-- }
-- Returns 'ok' (finalised now), 'already' (not active: settled by someone else,
-- or a draft), 'stale' (the data changed since the snapshot; recompute and
-- retry) or 'not_found'.
create function finalize_pact(p_pact uuid, p_payload jsonb) returns text
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_status text;
  v_members uuid[];
begin
  select p.couple_id into v_couple from pacts p where p.id = p_pact;
  if v_couple is null then return 'not_found'; end if;
  -- One finalisation at a time per couple: rescue debts span pacts.
  perform 1 from couples c where c.id = v_couple for no key update;
  select p.status into v_status from pacts p where p.id = p_pact for update;
  if v_status is distinct from 'active' then return 'already'; end if;

  select array_agg(c.user_id) into v_members from commitments c where c.pact_id = p_pact;
  if array(select x::uuid from jsonb_array_elements_text(p_payload -> 'checkin_ids') x order by 1)
       is distinct from array(select ci.id from checkins ci join habits h on h.id = ci.habit_id
                               where h.pact_id = p_pact order by 1)
     or array(select x::uuid from jsonb_array_elements_text(p_payload -> 'rescue_ids') x order by 1)
       is distinct from array(select r.id from rescues r where r.pact_id = p_pact order by 1)
     or array(select x::uuid from jsonb_array_elements_text(p_payload -> 'open_debt_ids') x order by 1)
       is distinct from array(select d.id from rescue_debts d
                               where d.repaid_by_rescue_id is null
                                 and d.owed_by = any (v_members) and d.owed_to = any (v_members)
                               order by 1) then
    return 'stale';
  end if;

  -- The idempotency guard: only the call that flips the status writes results.
  update pacts set status = 'settled', settled_at = now(), stamp = (p_payload ->> 'stamp')::boolean
   where id = p_pact and status = 'active';
  if not found then return 'already'; end if;

  insert into week_results (pact_id, user_id, outcome, forfeit_item_id, forfeit_status)
  select p_pact, (r ->> 'user_id')::uuid, r ->> 'outcome', (r ->> 'forfeit_item_id')::uuid,
         case when r ->> 'outcome' = 'owes' then 'owed' else 'none' end
    from jsonb_array_elements(p_payload -> 'results') r;

  update rescues rs set outcome = r ->> 'outcome'
    from jsonb_array_elements(p_payload -> 'rescues') r
   where rs.id = (r ->> 'id')::uuid and rs.pact_id = p_pact;

  insert into rescue_debts (owed_by, owed_to, rescue_id)
  select (r ->> 'owed_by')::uuid, (r ->> 'owed_to')::uuid, (r ->> 'rescue_id')::uuid
    from jsonb_array_elements(p_payload -> 'debts_created') r;

  update rescue_debts d set repaid_by_rescue_id = (r ->> 'rescue_id')::uuid
    from jsonb_array_elements(p_payload -> 'debts_repaid') r
   where d.id = (r ->> 'debt_id')::uuid and d.repaid_by_rescue_id is null;

  return 'ok';
end;
$$;
revoke execute on function finalize_pact(uuid, jsonb) from public, anon, authenticated;
grant execute on function finalize_pact(uuid, jsonb) to service_role;

-- Hourly at minute 5: POST { action: 'finalizeDue' } to the api function with
-- the service-role key. The URL and key come from Vault and are NOT created
-- here (no keys in the repo). In production, once per project, run in the SQL
-- editor:
--   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/api', 'api_url');
--   select vault.create_secret('<the api function''s SUPABASE_SERVICE_ROLE_KEY>', 'service_role_key');
-- Until both exist the job runs and does nothing.
-- Guarded so a database without pg_cron / pg_net still migrates.
do $do$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('pact-finalize-due', '5 * * * *', $job$
      select net.http_post(
        url := s.url,
        headers := jsonb_build_object('content-type', 'application/json', 'authorization', 'Bearer ' || s.key),
        body := '{"action":"finalizeDue"}'::jsonb,
        timeout_milliseconds := 60000
      )
      from (select (select decrypted_secret from vault.decrypted_secrets where name = 'api_url') as url,
                   (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key') as key) s
      where s.url is not null and s.key is not null;
    $job$);
  else
    raise notice 'pg_cron or pg_net is not available: the finalize-due job was not scheduled';
  end if;
end
$do$;
