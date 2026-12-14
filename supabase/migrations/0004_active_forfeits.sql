-- Forfeits both partners approved and nobody vetoed. security_invoker makes
-- the caller's RLS on forfeit_items apply, so a user only sees their couple's.
create view active_forfeits with (security_invoker = true) as
select fi.couple_id, fi.id, fi.title
from forfeit_items fi
where fi.vetoed_by is null
  and cardinality(fi.approved_by) >= 2
  and (select count(*) from members m where m.couple_id = fi.couple_id) = 2
  and not exists (
    select 1 from members m where m.couple_id = fi.couple_id and m.user_id <> all (fi.approved_by)
  );

grant select on active_forfeits to authenticated;

-- Atomic, idempotent approval (no lost update when both partners tap at once).
-- Returns the item's state after the update, or no row if the item is not in
-- the user's couple.
create function approve_forfeit(p_item uuid, p_user uuid)
returns table (active boolean) language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_ok boolean;
begin
  select couple_id into v_couple from members where user_id = p_user;
  if v_couple is null then return; end if;
  update forfeit_items
     set approved_by = case when p_user = any (approved_by) then approved_by else array_append(approved_by, p_user) end
   where id = p_item and couple_id = v_couple;
  if not found then return; end if;
  select exists (select 1 from active_forfeits af where af.id = p_item) into v_ok;
  return query select v_ok;
end;
$$;
revoke execute on function approve_forfeit(uuid, uuid) from public, anon, authenticated;
