-- Joining with habits, leaving with history, deleting an account.
-- An ended couple is a read-only archive: every write function works through `members`, and nobody is
-- a member of it any more.

-- A couple nobody belongs to, now or in the past, is deleted. Covers leaving, joining and account deletion.
drop function delete_couple_if_empty(uuid);
create function delete_unused_couple() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from couples c
   where c.id = old.couple_id
     and not exists (select 1 from members m where m.couple_id = c.id)
     and not exists (select 1 from past_members p where p.couple_id = c.id);
  return null;
end;
$$;
create trigger members_delete_unused_couple after delete or update of couple_id on members
  for each row execute function delete_unused_couple();
create trigger past_members_delete_unused_couple after delete on past_members
  for each row execute function delete_unused_couple();

-- Makes a couple's running week final as it stands: no favours, no step. The caller holds the couple lock.
create function end_running_week(p_couple uuid, p_now timestamptz) returns void
language sql set search_path = public as $$
  update habit_weeks hw set count = week_count(hw.habit_id, w.id), kept = week_count(hw.habit_id, w.id) >= hw.target
    from weeks w where w.id = hw.week_id and w.couple_id = p_couple and w.status = 'open';
  update weeks set status = 'final', good = false, final_at = p_now, revision = revision + 1
   where couple_id = p_couple and status = 'open';
$$;

-- Ends the couple of two that p_user is in and archives it for both. Returns the staying partner's
-- new couple, or null when p_user has no partner. p_today is the couple's local day; p_start is the
-- first day the staying partner's habits run on their own.
create function leave_couple(p_user uuid, p_now timestamptz, p_today date, p_start date) returns uuid
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_partner uuid;
  v_new uuid;
  v_habit uuid;
begin
  select m.couple_id into v_couple from members m where m.user_id = p_user;
  perform 1 from couples c where c.id = v_couple for update;
  select m.user_id into v_partner from members m
   where m.couple_id = v_couple and m.user_id <> p_user
     and exists (select 1 from members me where me.user_id = p_user and me.couple_id = v_couple);
  if v_partner is null then return null; end if;

  -- The running week ends here: no favours, no step.
  perform end_running_week(v_couple, p_now);

  insert into couples (timezone, settle_weekday, settle_time)
  select c.timezone, c.settle_weekday, c.settle_time from couples c where c.id = v_couple
  returning id into v_new;
  insert into favours (couple_id, title, is_preset, created_by, approved_by)
  select v_new, f.title, f.is_preset, case when f.created_by = v_partner then v_partner end,
         case when v_partner = any (f.approved_by) then array[v_partner] else '{}'::uuid[] end
    from favours f where f.couple_id = v_couple and f.removed_by is null
     and (f.is_preset or f.created_by = v_partner); -- not what the other person wrote: a later partner reads this menu

  insert into past_members (couple_id, user_id, display_name, left_at)
  select v_couple, m.user_id, m.display_name, p_now from members m where m.couple_id = v_couple;
  update members set couple_id = v_new where user_id = v_partner;
  delete from members where user_id = p_user;

  for v_habit in
    insert into habits (couple_id, user_id, what, cue, identity, target, reminder_time, counts_toward_dream, status, active_from, created_at)
    select v_new, h.user_id, h.what, h.cue, h.identity, h.target, h.reminder_time, h.counts_toward_dream, 'active', p_start, h.created_at
      from habits h where h.couple_id = v_couple and h.user_id = v_partner and h.status = 'active'
    returning id
  loop
    perform start_habit(v_habit, p_start);
  end loop;

  delete from habits where couple_id = v_couple and status in ('waiting', 'resting');
  update habits set status = 'ended', ended_on = p_today where couple_id = v_couple and status = 'active';
  update habit_offers o set status = 'withdrawn' from habits h
   where h.id = o.habit_id and h.couple_id = v_couple and o.status = 'open';
  update dream_offers o set status = 'withdrawn' from dreams d
   where d.id = o.dream_id and d.couple_id = v_couple and o.status = 'open';
  update dreams set status = case status when 'active' then 'stopped' else 'saved' end
   where couple_id = v_couple and status in ('active', 'waiting');
  delete from invites where couple_id = v_couple and used_at is null;
  update couples set ended_at = p_now where id = v_couple;
  return v_new;
end;
$$;

-- Claims an invite and moves the person into its couple, with everything they started on their own.
-- p_today and p_week_start are the inviting couple's local day and the first day of its current week.
-- The person's running week goes on in the new couple if that has the same week still open. Otherwise it
-- ends here and stays in their archive, and their habits join the new couple's week from today.
-- outcome: 'ok' | 'not_found' | 'own_invite' | 'already_in_couple' | 'invite_used' | 'invite_expired' | 'couple_full'
create function join_couple(p_user uuid, p_name text, p_code text, p_now timestamptz, p_today date, p_week_start date) returns text
language plpgsql set search_path = public as $$
declare
  v_invite invites%rowtype;
  v_old uuid;
  v_new uuid;
  v_keep boolean;
  v_same_week boolean;
begin
  select i.couple_id into v_new from invites i where i.code = p_code;
  select m.couple_id into v_old from members m where m.user_id = p_user;
  -- Both couples, always in the same order, so two people joining each other can't block each other.
  perform 1 from couples c where c.id in (v_new, v_old) order by c.id for update;
  select i.* into v_invite from invites i where i.code = p_code;
  if v_invite.code is null or not exists (select 1 from couples c where c.id = v_new and c.ended_at is null) then
    return 'not_found';
  end if;
  if v_old is distinct from (select m.couple_id from members m where m.user_id = p_user) then return 'already_in_couple'; end if;
  if v_invite.created_by = p_user or v_new = v_old then return 'own_invite'; end if;
  if exists (select 1 from members m where m.couple_id = v_old and m.user_id <> p_user) then return 'already_in_couple'; end if;
  if v_invite.used_at is not null then return 'invite_used'; end if;
  if v_invite.expires_at <= p_now then return 'invite_expired'; end if;
  if (select count(*) from members m where m.couple_id = v_new) >= 2 then return 'couple_full'; end if;

  update invites set used_at = p_now where code = p_code;
  if v_old is null then
    insert into members (user_id, couple_id, display_name) values (p_user, v_new, p_name);
    update weeks set revision = revision + 1 where couple_id = v_new and status = 'open';
    return 'ok';
  end if;

  v_same_week := exists (select 1 from weeks w where w.couple_id = v_old and w.status = 'open' and w.week_start = p_week_start)
    and not exists (select 1 from weeks w where w.couple_id = v_new
                      and daterange(w.week_start, w.week_start + 7) && daterange(p_week_start, p_week_start + 7)
                      and not (w.week_start = p_week_start and w.status = 'open'));
  if v_same_week then
    delete from weeks where couple_id = v_old and status = 'open';
  else
    perform end_running_week(v_old, p_now);
  end if;
  update habits set couple_id = v_new, sealed = false, favour_id = null,
         active_from = case when v_same_week then greatest(active_from, p_week_start) else p_today end
   where couple_id = v_old and status = 'active';
  perform add_habit_to_week(w.id, h.id) from weeks w join habits h on h.couple_id = w.couple_id
   where w.couple_id = v_new and w.status = 'open' and h.user_id = p_user and h.status = 'active';
  update dreams set couple_id = v_new where couple_id = v_old and status = 'saved';
  insert into favours (couple_id, title, is_preset, created_by, approved_by)
  select v_new, f.title, false, f.created_by, f.approved_by from favours f
   where f.couple_id = v_old and not f.is_preset and f.removed_by is null
     and not exists (select 1 from favours t where t.couple_id = v_new and lower(t.title) = lower(f.title));

  -- Final weeks and ended habits stay with the person who had them.
  v_keep := exists (select 1 from weeks w where w.couple_id = v_old)
         or exists (select 1 from habits h where h.couple_id = v_old)
         or exists (select 1 from dreams d where d.couple_id = v_old);
  if v_keep then
    insert into past_members (couple_id, user_id, display_name, left_at)
    select v_old, m.user_id, m.display_name, p_now from members m where m.user_id = p_user;
    delete from invites where couple_id = v_old and used_at is null;
    update couples set ended_at = p_now where id = v_old;
  end if;
  update members set couple_id = v_new, display_name = p_name where user_id = p_user;
  update weeks set revision = revision + 1 where couple_id = v_new and status = 'open';
  return 'ok';
end;
$$;

-- Photos ---------------------------------------------------------------------

create index checkins_photo_path_idx on checkins (photo_path) where photo_path is not null;
create index jar_entries_photo_path_idx on jar_entries (photo_path) where photo_path is not null;
create index dreams_photo_path_idx on dreams (photo_path) where photo_path is not null;
create index dream_offers_photo_path_idx on dream_offers (photo_path) where photo_path is not null;

-- Everything in your couple's folder, and any photo that a row you can read points to: an archive's,
-- or one a partner took before they joined. The subqueries run under those tables' own policies.
drop policy proofs_select on storage.objects;
create policy proofs_select on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and (
    (storage.foldername(objects.name))[1] = my_couple_id()::text
    or exists (select 1 from public.checkins c where c.photo_path = objects.name)
    or exists (select 1 from public.jar_entries j where j.photo_path = objects.name)
    or exists (select 1 from public.dreams d where d.photo_path = objects.name)
    or exists (select 1 from public.dream_offers o where o.photo_path = objects.name)
  ));

-- Every photo a person uploaded, in any couple: paths are `<couple>/<user>/<file>`.
create function user_photo_names(p_user uuid, p_limit int default 1000) returns setof text
language sql stable set search_path = public as $$
  select o.name from storage.objects o
   where o.bucket_id = 'proofs' and split_part(o.name, '/', 2) = p_user::text
   order by o.name limit p_limit;
$$;

-- Takes a person's photos and words out of rows that stay with their partner. The rest of what they
-- wrote goes with their auth user.
create function forget_person(p_user uuid) returns void
language plpgsql set search_path = public as $$
begin
  update jar_entries set memory = null where owed_to = p_user;
  update jar_entries set photo_path = null where split_part(photo_path, '/', 2) = p_user::text;
  update dreams set picture_kind = 'postcard', postcard = 'lisbon', photo_path = null, photo_x = null, photo_y = null, photo_zoom = null
   where split_part(photo_path, '/', 2) = p_user::text;
  update dream_offers set picture_kind = 'postcard', postcard = 'lisbon', photo_path = null, photo_x = null, photo_y = null, photo_zoom = null
   where split_part(photo_path, '/', 2) = p_user::text;
end;
$$;

drop function storage_object_names(text, int);

revoke execute on function delete_unused_couple() from public, anon, authenticated;
do $$
declare
  f text;
begin
  foreach f in array array[
    'end_running_week(uuid, timestamptz)', 'leave_couple(uuid, timestamptz, date, date)', 'join_couple(uuid, text, text, timestamptz, date, date)',
    'user_photo_names(uuid, int)', 'forget_person(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
