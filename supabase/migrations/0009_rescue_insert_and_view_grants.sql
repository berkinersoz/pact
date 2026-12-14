-- Records a rescue under a share lock on the pact, so it serialises with
-- finalize_pact's FOR UPDATE (same pattern as check_in). Returns one row:
--   status 'ok' with the new rescue id, 'not_active' when the pact is no longer
--   active, or 'duplicate' when the rescued partner was already rescued.
create function rescue_insert(p_pact uuid, p_rescuer uuid, p_rescued uuid, p_act text, p_photo text)
returns table (status text, rescue_id uuid)
language plpgsql set search_path = public as $$
declare
  v_id uuid;
begin
  perform 1 from pacts p where p.id = p_pact and p.status = 'active' for share of p;
  if not found then
    return query select 'not_active'::text, null::uuid;
    return;
  end if;
  insert into rescues (pact_id, rescuer_id, rescued_id, act, photo_path)
  values (p_pact, p_rescuer, p_rescued, p_act, p_photo)
  on conflict (pact_id, rescued_id) do nothing
  returning id into v_id;
  if v_id is null then
    return query select 'duplicate'::text, null::uuid;
  else
    return query select 'ok'::text, v_id;
  end if;
end;
$$;
revoke execute on function rescue_insert(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function rescue_insert(uuid, uuid, uuid, text, text) to service_role;

-- active_forfeits is a read-only view for signed-in users.
revoke all on public.active_forfeits from anon;
revoke insert, update, delete on public.active_forfeits from authenticated;
