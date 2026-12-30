-- Settle-up. Edge code works out the result from a snapshot; finalize_week writes it only if nothing
-- changed since (weeks.revision). Every function locks the couple first, then the week.

-- Everything a settlement is worked out from, read in one statement.
create function week_snapshot(p_week uuid) returns jsonb
language sql stable set search_path = public as $$
  select jsonb_build_object(
    'revision', w.revision,
    'members', (select coalesce(jsonb_agg(m.user_id), '[]') from members m where m.couple_id = w.couple_id),
    'habits', (select coalesce(jsonb_agg(jsonb_build_object(
        'habitId', hw.habit_id, 'userId', hw.user_id, 'target', hw.target, 'count', week_count(hw.habit_id, w.id),
        'favourId', hw.favour_id, 'counts', hw.counts_toward_dream)), '[]')
      from habit_weeks hw where hw.week_id = w.id))
    from weeks w where w.id = p_week;
$$;

-- The step a good week earns: the next one of a Dream that had started by the week's last day.
create function next_step(p_week uuid) returns table (dream_id uuid, number int, arrived boolean)
language sql stable set search_path = public as $$
  select d.id, steps_taken(d.id) + 1, steps_taken(d.id) + 1 >= d.steps
    from weeks w join dreams d on d.couple_id = w.couple_id
   where w.id = p_week and d.status = 'active' and d.started_on <= w.week_start + 6;
$$;

-- p_payload is core's WeekResult.
-- outcome: 'ok' | 'already' | 'stale' (something changed since the snapshot) | 'not_due'
create function finalize_week(p_week uuid, p_now timestamptz, p_revision int, p_payload jsonb) returns text
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_week weeks%rowtype;
  v_step record;
begin
  select w.couple_id into v_couple from weeks w where w.id = p_week;
  perform 1 from couples c where c.id = v_couple for update;
  select w.* into v_week from weeks w where w.id = p_week for update;
  if v_week.id is null or v_week.status = 'final' then return 'already'; end if;
  if v_week.revision <> p_revision then return 'stale'; end if;
  if p_now < week_deadline(p_week) and (p_now < v_week.settle_opens_at or exists (
       select 1 from members m where m.couple_id = v_couple and m.user_id <> all (v_week.confirmed_by))) then
    return 'not_due';
  end if;

  update habit_weeks hw set count = h.count, kept = h.kept
    from jsonb_to_recordset(p_payload -> 'habits') as h("habitId" uuid, count int, kept boolean)
   where hw.week_id = p_week and hw.habit_id = h."habitId";
  insert into jar_entries (couple_id, week_id, habit_id, favour_id, owed_by, owed_to)
  select v_couple, p_week, j."habitId", j."favourId", j."owedBy", j."owedTo"
    from jsonb_to_recordset(p_payload -> 'jar') as j("habitId" uuid, "favourId" uuid, "owedBy" uuid, "owedTo" uuid);

  if (p_payload ->> 'good')::boolean then
    select * into v_step from next_step(p_week);
    if found then
      update weeks set dream_id = v_step.dream_id, step_number = v_step.number where id = p_week;
      if v_step.arrived then
        update dreams set status = 'arrived', arrived_on = v_week.week_start + 6 where id = v_step.dream_id;
        update dream_offers set status = 'withdrawn' where dream_id = v_step.dream_id and status = 'open';
      end if;
    end if;
  end if;
  update weeks set status = 'final', good = (p_payload ->> 'good')::boolean, final_at = p_now where id = p_week;
  return 'ok';
end;
$$;

-- outcome: 'ok' | 'not_found' | 'partner_missing' | 'settle_not_open'
create function confirm_week(p_week uuid, p_user uuid, p_now timestamptz) returns text
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_week weeks%rowtype;
begin
  select m.couple_id into v_couple from members m where m.user_id = p_user;
  perform 1 from couples c where c.id = v_couple for update;
  select w.* into v_week from weeks w
   where w.id = p_week and w.couple_id = v_couple
     and exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple) for update;
  if v_week.id is null then return 'not_found'; end if;
  if v_week.status = 'final' then return 'ok'; end if;
  if (select count(*) from members m where m.couple_id = v_couple) < 2 then return 'partner_missing'; end if;
  if p_now < v_week.settle_opens_at then return 'settle_not_open'; end if;
  update weeks set confirmed_by = array_append(confirmed_by, p_user)
   where id = p_week and p_user <> all (confirmed_by);
  return 'ok';
end;
$$;

-- Your answer can change until your partner has answered too: from then on both can read both.
-- outcome: 'ok' | 'not_found' | 'settle_not_open' | 'week_finalized'
create function answer_week(p_week uuid, p_user uuid, p_feeling text, p_moment text, p_now timestamptz) returns text
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_opens timestamptz;
begin
  select m.couple_id into v_couple from members m where m.user_id = p_user;
  perform 1 from couples c where c.id = v_couple for update;
  select w.settle_opens_at into v_opens from weeks w
   where w.id = p_week and w.couple_id = v_couple
     and exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple);
  if v_opens is null then return 'not_found'; end if;
  if p_now < v_opens then return 'settle_not_open'; end if;
  if exists (select 1 from week_feelings f where f.week_id = p_week and f.user_id = p_user)
     and exists (select 1 from week_feelings f where f.week_id = p_week and f.user_id <> p_user) then
    return 'week_finalized';
  end if;
  insert into week_feelings (week_id, user_id, feeling, best_moment) values (p_week, p_user, p_feeling, p_moment)
  on conflict (week_id, user_id) do update set feeling = excluded.feeling, best_moment = excluded.best_moment;
  return 'ok';
end;
$$;

-- The one who receives a favour marks it done. Again later: adds or replaces the photo and the memory,
-- and keeps the day. replaced_photo is a photo that nothing uses any more.
-- outcome: 'ok' | 'not_found' | 'not_your_habit'
create function mark_favour_done(p_entry uuid, p_user uuid, p_photo text, p_memory text, p_now timestamptz)
returns table (outcome text, replaced_photo text)
language plpgsql set search_path = public as $$
declare
  v_entry jar_entries%rowtype;
begin
  select j.* into v_entry from jar_entries j
   where j.id = p_entry and j.couple_id = (select m.couple_id from members m where m.user_id = p_user) for update;
  if v_entry.id is null then return query select 'not_found'::text, null::text; return; end if;
  if v_entry.owed_to is distinct from p_user then return query select 'not_your_habit'::text, null::text; return; end if;
  update jar_entries set status = 'done', done_at = coalesce(done_at, p_now),
         photo_path = coalesce(p_photo, photo_path), memory = coalesce(p_memory, memory)
   where id = p_entry;
  return query select 'ok'::text, case when p_photo <> v_entry.photo_path then v_entry.photo_path end;
end;
$$;

-- Couples the hourly job has something to do for: a week past its deadline, a habit that should rest,
-- or no week yet for today. "Today" is the latest date anywhere on Earth, so nobody is left out and no
-- time zone name can break the query; looking at a couple early changes nothing.
create function due_couples(p_now timestamptz, p_after uuid default '00000000-0000-0000-0000-000000000000', p_limit int default 500)
returns table (couple_id uuid)
language sql stable set search_path = public as $$
  select c.id from couples c
   where c.ended_at is null and c.id > p_after and (
     exists (select 1 from weeks w where w.couple_id = c.id and w.status = 'open'
               and w.settle_opens_at <= p_now and week_deadline(w.id) <= p_now)
     or exists (select 1 from habits h join habit_offers o on o.habit_id = h.id
                 where h.couple_id = c.id and h.status = 'waiting' and o.status = 'open'
                   and o.sent_at + interval '168 hours' <= p_now)
     or (exists (select 1 from habits h where h.couple_id = c.id and h.status = 'active')
         and not exists (select 1 from weeks w where w.couple_id = c.id
                           and w.week_start + 6 >= ((p_now at time zone 'utc') + interval '14 hours')::date)))
   order by c.id limit p_limit;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'week_snapshot(uuid)', 'next_step(uuid)', 'finalize_week(uuid, timestamptz, int, jsonb)',
    'confirm_week(uuid, uuid, timestamptz)', 'answer_week(uuid, uuid, text, text, timestamptz)',
    'mark_favour_done(uuid, uuid, text, text, timestamptz)', 'due_couples(timestamptz, uuid, int)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
