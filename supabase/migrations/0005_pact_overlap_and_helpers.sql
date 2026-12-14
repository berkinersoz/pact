-- A couple's pact date ranges may never overlap (gaps are fine).
create extension if not exists btree_gist;

alter table pacts add constraint pacts_no_overlap
  exclude using gist (couple_id with =, daterange(week_start, week_start + 7) with &&);

-- Deletes a couple only when it has no members, in one statement (no
-- check-then-delete race). Returns whether a row was deleted.
create function delete_couple_if_empty(p_couple uuid) returns boolean
language sql set search_path = public as $$
  with d as (
    delete from couples c
     where c.id = p_couple and not exists (select 1 from members m where m.couple_id = c.id)
    returning 1
  )
  select exists (select 1 from d);
$$;
revoke execute on function delete_couple_if_empty(uuid) from public, anon, authenticated;

-- Atomic, idempotent signature. Returns the signatures after the update, or
-- null when the pact is not a draft (or not in the user's couple).
create function sign_pact(p_pact uuid, p_user uuid) returns uuid[]
language plpgsql set search_path = public as $$
declare
  v_signed uuid[];
begin
  update pacts p
     set signed_by = case when p_user = any (p.signed_by) then p.signed_by else array_append(p.signed_by, p_user) end
   where p.id = p_pact and p.status = 'draft'
     and p.couple_id = (select couple_id from members where user_id = p_user)
  returning p.signed_by into v_signed;
  return v_signed;
end;
$$;
revoke execute on function sign_pact(uuid, uuid) from public, anon, authenticated;
