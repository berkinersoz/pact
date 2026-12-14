-- Account deletion (DB part) and check-in writes serialised with finalize_pact.
-- Functions are SECURITY INVOKER (default), search_path pinned, service role only.

-- Removes a user's data from their couple, under the couple row lock.
-- Partner remains: the couple's draft/active pacts (cascading habits, commitments,
-- check-ins, rescues), its active season, every rescue debt of either user, owed
-- forfeits and unused invites go; the user's member row goes. Settled pacts and
-- their other history stay (a season that still holds settled pacts is closed as
-- 'missed' instead of deleted, which would cascade them away).
-- Nobody remains: the couple row goes (cascades everything).
-- Idempotent: a user with no member row is a no-op.
-- Returns 'no_couple' | 'left' | 'couple_deleted'. The caller deletes the auth user afterwards.
create function delete_account_data(p_user uuid) returns text
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_partner uuid;
begin
  select m.couple_id into v_couple from members m where m.user_id = p_user;
  if v_couple is null then return 'no_couple'; end if;
  perform 1 from couples c where c.id = v_couple for update;
  -- Re-read under the lock: a concurrent call may already have removed the member.
  select m.couple_id into v_couple from members m where m.user_id = p_user;
  if v_couple is null then return 'no_couple'; end if;
  select m.user_id into v_partner from members m where m.couple_id = v_couple and m.user_id <> p_user;

  if v_partner is null then
    delete from couples where id = v_couple;
    return 'couple_deleted';
  end if;

  delete from rescue_debts where owed_by in (p_user, v_partner) or owed_to in (p_user, v_partner);
  delete from week_results wr using pacts p
   where wr.pact_id = p.id and p.couple_id = v_couple and wr.forfeit_status = 'owed';
  delete from pacts where couple_id = v_couple and status in ('draft', 'active');
  -- Active season: delete it, unless settled pacts still belong to it.
  delete from seasons s where s.couple_id = v_couple and s.status = 'active'
     and not exists (select 1 from pacts p where p.season_id = s.id);
  update seasons set status = 'missed' where couple_id = v_couple and status = 'active';
  delete from invites where couple_id = v_couple and used_at is null;

  -- A veto must outlive its author (set-null would silently lift it).
  update forfeit_items set vetoed_by = v_partner where couple_id = v_couple and vetoed_by = p_user;
  update forfeit_items set approved_by = array_remove(approved_by, p_user),
                           created_by = case when created_by = p_user then null else created_by end
   where couple_id = v_couple and (p_user = any (approved_by) or created_by = p_user);

  delete from members where user_id = p_user;
  return 'left';
end;
$$;
revoke execute on function delete_account_data(uuid) from public, anon, authenticated;
grant execute on function delete_account_data(uuid) to service_role;

-- Records a check-in under a share lock on the habit's pact, so it serialises with
-- finalize_pact's FOR UPDATE. Returns no row when the pact is not active.
-- Concurrent duplicates all return the one row; a photo is added if missing.
create function check_in(p_habit uuid, p_user uuid, p_date date, p_photo text)
returns table (checkin_id uuid)
language plpgsql set search_path = public as $$
declare
  v_id uuid;
begin
  perform 1 from pacts p join habits h on h.pact_id = p.id
   where h.id = p_habit and p.status = 'active' for share of p;
  if not found then return; end if;

  insert into checkins (habit_id, user_id, local_date, photo_path)
  values (p_habit, p_user, p_date, p_photo)
  on conflict (habit_id, local_date) do nothing;
  select c.id into v_id from checkins c where c.habit_id = p_habit and c.local_date = p_date;
  -- A racing undo may have removed the row between insert and select: return no row; the caller retries.
  if v_id is null then return; end if;
  if p_photo is not null then
    update checkins set photo_path = p_photo where id = v_id and photo_path is null;
  end if;
  return query select v_id;
end;
$$;
revoke execute on function check_in(uuid, uuid, date, text) from public, anon, authenticated;
grant execute on function check_in(uuid, uuid, date, text) to service_role;

-- Deletes a check-in under the same share lock. Returns no row when the pact is
-- not active (or the check-in is gone); else the deleted row's photo_path.
create function undo_check_in(p_checkin uuid)
returns table (photo_path text)
language plpgsql set search_path = public as $$
declare
  v_photo text;
begin
  perform 1 from checkins c join habits h on h.id = c.habit_id join pacts p on p.id = h.pact_id
   where c.id = p_checkin and p.status = 'active' for share of p;
  if not found then return; end if;
  delete from checkins c where c.id = p_checkin returning c.photo_path into v_photo;
  if not found then return; end if;
  return query select v_photo;
end;
$$;
revoke execute on function undo_check_in(uuid) from public, anon, authenticated;
grant execute on function undo_check_in(uuid) to service_role;

-- Object names in the proofs bucket under a prefix (nested paths included), for
-- account deletion. `starts_with` avoids LIKE-escaping surprises. Service role only.
create function storage_object_names(p_prefix text, p_limit int default 1000)
returns setof text
language sql stable set search_path = public as $$
  select o.name from storage.objects o
   where o.bucket_id = 'proofs' and starts_with(o.name, p_prefix)
   order by o.name limit p_limit;
$$;
revoke execute on function storage_object_names(text, int) from public, anon, authenticated;
grant execute on function storage_object_names(text, int) to service_role;

-- Photo paths referenced by check-ins and rescues (of either partner) on a couple's
-- draft/active pacts, i.e. the pacts delete_account_data removes. Service role only.
create function open_pact_photo_paths(p_couple uuid) returns setof text
language sql stable set search_path = public as $$
  select c.photo_path from checkins c join habits h on h.id = c.habit_id join pacts p on p.id = h.pact_id
   where p.couple_id = p_couple and p.status in ('draft', 'active') and c.photo_path is not null
  union
  select r.photo_path from rescues r join pacts p on p.id = r.pact_id
   where p.couple_id = p_couple and p.status in ('draft', 'active') and r.photo_path is not null;
$$;
revoke execute on function open_pact_photo_paths(uuid) from public, anon, authenticated;
grant execute on function open_pact_photo_paths(uuid) to service_role;
