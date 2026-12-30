-- Weeks open by themselves with a snapshot of every running habit; check-ins belong to a week by date.
-- Every function here locks the couple first, then the week. None of them reads the clock:
-- the caller passes the instant (p_now) and the couple's local day (p_day).

-- When a week closes: 18 hours after settle-up opens, or at the settle time for someone on their own.
create function week_deadline(p_week uuid) returns timestamptz
language sql stable set search_path = public as $$
  select case when (select count(*) from members m where m.couple_id = w.couple_id) >= 2
              then w.finalize_at else w.settle_opens_at end
    from weeks w where w.id = p_week;
$$;

-- Adds a habit to a week as it is now. A habit that isn't sealed by both owes nothing and doesn't count.
create function add_habit_to_week(p_week uuid, p_habit uuid) returns void
language sql set search_path = public as $$
  insert into habit_weeks (week_id, habit_id, user_id, first_day, target, favour_id, counts_toward_dream)
  select w.id, h.id, h.user_id, d.first_day,
         least(h.target, w.week_start + 7 - d.first_day),
         case when h.sealed then f.id end,
         h.sealed and h.counts_toward_dream
    from weeks w
    join habits h on h.id = p_habit and h.couple_id = w.couple_id
    cross join lateral (select greatest(h.active_from, w.week_start) as first_day) d
    left join favours f on f.id = h.favour_id and f.removed_by is null
   where w.id = p_week and d.first_day <= w.week_start + 6
  on conflict (week_id, habit_id) do nothing;
$$;

-- Opens a week once. Does nothing when it exists, overlaps another week, or no habit runs in it.
create function open_week(p_couple uuid, p_week_start date, p_opens timestamptz, p_finalize timestamptz) returns uuid
language plpgsql set search_path = public as $$
declare
  v_week uuid;
begin
  perform 1 from couples c where c.id = p_couple and c.ended_at is null for update;
  if not found then return null; end if;
  if not exists (select 1 from habits h where h.couple_id = p_couple and h.status = 'active'
                   and h.active_from <= p_week_start + 6) then
    return null;
  end if;
  insert into weeks (couple_id, week_start, settle_opens_at, finalize_at)
  values (p_couple, p_week_start, p_opens, p_finalize)
  on conflict do nothing
  returning id into v_week;
  if v_week is null then return null; end if;
  perform add_habit_to_week(v_week, h.id) from habits h
    where h.couple_id = p_couple and h.status = 'active' and h.active_from <= p_week_start + 6;
  return v_week;
end;
$$;

-- Starts a habit on p_day and puts it in the open week that contains that day. If that week is
-- final or not open yet, the habit joins the next week that opens. The caller holds the couple lock.
create function start_habit(p_habit uuid, p_day date) returns void
language plpgsql set search_path = public as $$
declare
  v_week uuid;
begin
  update habits set status = 'active', active_from = p_day where id = p_habit;
  select w.id into v_week from weeks w join habits h on h.couple_id = w.couple_id
   where h.id = p_habit and w.status = 'open' and p_day between w.week_start and w.week_start + 6
   for update of w;
  if found then
    perform add_habit_to_week(v_week, p_habit);
    update weeks set revision = revision + 1 where id = v_week;
  end if;
end;
$$;

-- How many of the 3 places a person uses.
create function habit_places_used(p_user uuid, p_couple uuid) returns int
language sql stable set search_path = public as $$
  select count(*)::int from habits where user_id = p_user and couple_id = p_couple and status in ('waiting', 'active');
$$;

-- Makes a habit. Alone: active from p_day. In a couple: waiting, with an open offer from the owner.
-- p_favour is null exactly when the caller believes they are on their own.
-- outcome: 'ok' | 'changed' (the partner joined or left meanwhile) | 'limit_exceeded' | 'favour_not_active'
create function create_habit(
  p_couple uuid, p_user uuid, p_what text, p_cue text, p_identity text, p_target int, p_favour uuid,
  p_reminder time, p_counts boolean, p_now timestamptz, p_day date
) returns table (outcome text, habit_id uuid, offer_id uuid)
language plpgsql set search_path = public as $$
declare
  v_members int;
  v_habit uuid;
  v_offer uuid;
begin
  perform 1 from couples c where c.id = p_couple for update;
  select count(*) into v_members from members m where m.couple_id = p_couple;
  if not exists (select 1 from members m where m.couple_id = p_couple and m.user_id = p_user)
     or (v_members = 2) <> (p_favour is not null) then
    return query select 'changed'::text, null::uuid, null::uuid; return;
  end if;
  if habit_places_used(p_user, p_couple) >= 3 then
    return query select 'limit_exceeded'::text, null::uuid, null::uuid; return;
  end if;
  if p_favour is not null then
    perform 1 from favours f where f.id = p_favour and f.couple_id = p_couple and f.removed_by is null for share;
    if not found then
      return query select 'favour_not_active'::text, null::uuid, null::uuid; return;
    end if;
  end if;

  insert into habits (couple_id, user_id, what, cue, identity, target, favour_id, reminder_time, counts_toward_dream, status)
  values (p_couple, p_user, p_what, p_cue, p_identity, p_target, p_favour, p_reminder, p_counts, 'waiting')
  returning id into v_habit;
  if v_members = 1 then
    perform start_habit(v_habit, p_day);
  else
    insert into habit_offers (habit_id, from_user, target, cue, favour_id, sent_at)
    values (v_habit, p_user, p_target, p_cue, p_favour, p_now)
    returning id into v_offer;
  end if;
  return query select 'ok'::text, v_habit, v_offer;
end;
$$;

create function week_count(p_habit uuid, p_week uuid) returns int
language sql stable set search_path = public as $$
  select count(*)::int from checkins c join weeks w on w.id = p_week
   where c.habit_id = p_habit and c.local_date between w.week_start and w.week_start + 6;
$$;

-- Records a check-in for the week its date is in. A second one on the same day changes nothing,
-- except that a photo is added if there was none.
-- outcome: 'ok' | 'not_found' | 'not_sealed' | 'date_out_of_range' | 'week_finalized'
create function check_in(p_habit uuid, p_user uuid, p_date date, p_photo text, p_now timestamptz)
returns table (outcome text, checkin_id uuid, count int, target int)
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_status text;
  v_week weeks%rowtype;
  v_hw habit_weeks%rowtype;
  v_id uuid;
begin
  select h.couple_id into v_couple from habits h where h.id = p_habit;
  perform 1 from couples c where c.id = v_couple for update;
  -- Read again under the lock: joining a partner moves habits to their couple.
  select h.status into v_status from habits h
   where h.id = p_habit and h.user_id = p_user and h.couple_id = v_couple
     and exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple);
  if v_status is null then return query select 'not_found'::text, null::uuid, null::int, null::int; return; end if;
  if v_status in ('waiting', 'resting') then
    return query select 'not_sealed'::text, null::uuid, null::int, null::int; return;
  end if;

  select w.* into v_week from weeks w
   where w.couple_id = v_couple and p_date between w.week_start and w.week_start + 6 for update;
  select hw.* into v_hw from habit_weeks hw where hw.week_id = v_week.id and hw.habit_id = p_habit;
  if v_hw.week_id is null or p_date < v_hw.first_day then
    return query select 'date_out_of_range'::text, null::uuid, null::int, null::int; return;
  end if;
  if v_week.status <> 'open' or p_now >= week_deadline(v_week.id) then
    return query select 'week_finalized'::text, null::uuid, null::int, null::int; return;
  end if;

  insert into checkins (habit_id, user_id, local_date, photo_path) values (p_habit, p_user, p_date, p_photo)
  on conflict (habit_id, local_date) do update set photo_path = coalesce(checkins.photo_path, excluded.photo_path)
  returning id into v_id;
  update weeks set revision = revision + 1 where id = v_week.id;
  return query select 'ok'::text, v_id, week_count(p_habit, v_week.id), v_hw.target;
end;
$$;

-- outcome: 'ok' (with the removed photo's path) | 'not_found' | 'week_finalized'
create function undo_check_in(p_checkin uuid, p_user uuid, p_now timestamptz)
returns table (outcome text, photo_path text, count int)
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_habit uuid;
  v_date date;
  v_photo text;
  v_week weeks%rowtype;
begin
  select h.couple_id into v_couple from checkins c join habits h on h.id = c.habit_id where c.id = p_checkin;
  perform 1 from couples c where c.id = v_couple for update;
  select c.habit_id, c.local_date into v_habit, v_date from checkins c join habits h on h.id = c.habit_id
   where c.id = p_checkin and c.user_id = p_user and h.couple_id = v_couple
     and exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple);
  if v_habit is null then return query select 'not_found'::text, null::text, null::int; return; end if;

  select w.* into v_week from weeks w
   where w.couple_id = v_couple and v_date between w.week_start and w.week_start + 6 for update;
  if v_week.id is null or v_week.status <> 'open' or p_now >= week_deadline(v_week.id) then
    return query select 'week_finalized'::text, null::text, null::int; return;
  end if;
  delete from checkins c where c.id = p_checkin returning c.photo_path into v_photo;
  update weeks set revision = revision + 1 where id = v_week.id;
  return query select 'ok'::text, v_photo, week_count(v_habit, v_week.id);
end;
$$;

-- Service role only, like every write function.
do $$
declare
  f text;
begin
  foreach f in array array[
    'week_deadline(uuid)', 'add_habit_to_week(uuid, uuid)', 'open_week(uuid, date, timestamptz, timestamptz)',
    'start_habit(uuid, date)', 'habit_places_used(uuid, uuid)',
    'create_habit(uuid, uuid, text, text, text, int, uuid, time, boolean, timestamptz, date)',
    'week_count(uuid, uuid)', 'check_in(uuid, uuid, date, text, timestamptz)', 'undo_check_in(uuid, uuid, timestamptz)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
