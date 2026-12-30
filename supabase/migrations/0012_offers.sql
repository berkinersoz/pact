-- Agreeing on a habit. An offer is one version of its terms, already sealed by its sender; the other
-- partner seals exactly that version or answers with their own. Every function locks the couple first.

-- Locks the habit's couple and returns the habit as it is under that lock, or a null row when it is
-- gone or the user isn't in its couple.
create function lock_habit(p_habit uuid, p_user uuid) returns habits
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_habit habits%rowtype;
begin
  select m.couple_id into v_couple from members m where m.user_id = p_user;
  perform 1 from couples c where c.id = v_couple for update;
  select h.* into v_habit from habits h
   where h.id = p_habit and h.couple_id = v_couple
     and exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple);
  return v_habit;
end;
$$;

-- Seals an offer: its values become the agreed ones. The caller holds the couple lock.
--   waiting             -> starts on p_day, this week at the lowered target and with its favour
--   active, not sealed  -> this week keeps its target and has no favour; the Dream switch applies now
--   active, sealed      -> applies from the next week
-- outcome: 'ok' | 'favour_not_active'
create function accept_habit_offer(p_offer uuid, p_day date) returns text
language plpgsql set search_path = public as $$
declare
  v_offer habit_offers%rowtype;
  v_habit habits%rowtype;
begin
  select o.* into v_offer from habit_offers o where o.id = p_offer;
  select h.* into v_habit from habits h where h.id = v_offer.habit_id;
  perform 1 from favours f where f.id = v_offer.favour_id and f.removed_by is null for update;
  if not found then return 'favour_not_active'; end if;

  update favours f
     set approved_by = (select array_agg(distinct u) from unnest(f.approved_by || array(
           select m.user_id from members m where m.couple_id = v_habit.couple_id)) u)
   where f.id = v_offer.favour_id;
  update habit_offers set status = 'accepted' where id = p_offer;
  update habits set target = v_offer.target, cue = v_offer.cue, favour_id = v_offer.favour_id, sealed = true
   where id = v_habit.id;

  if v_habit.status = 'waiting' then
    perform start_habit(v_habit.id, p_day);
  elsif not v_habit.sealed and v_habit.counts_toward_dream then
    perform count_habit_this_week(v_habit.id, p_day);
  end if;
  return 'ok';
end;
$$;

-- Turning the Dream switch on applies to the week p_day is in, if that week is still open.
create function count_habit_this_week(p_habit uuid, p_day date) returns void
language plpgsql set search_path = public as $$
declare
  v_week uuid;
begin
  update habit_weeks hw set counts_toward_dream = true from weeks w
   where hw.habit_id = p_habit and w.id = hw.week_id and w.status = 'open'
     and p_day between w.week_start and w.week_start + 6
  returning w.id into v_week;
  update weeks set revision = revision + 1 where id = v_week;
end;
$$;

-- outcome: 'ok' | 'not_found' | 'changed' | 'not_your_habit' (their own offer) | 'favour_not_active'
create function seal_habit(p_habit uuid, p_user uuid, p_offer uuid, p_day date) returns text
language plpgsql set search_path = public as $$
declare
  v_habit habits%rowtype;
  v_offer habit_offers%rowtype;
begin
  v_habit := lock_habit(p_habit, p_user);
  if v_habit.id is null then return 'not_found'; end if;
  select o.* into v_offer from habit_offers o where o.habit_id = p_habit and o.status = 'open';
  if v_offer.id is distinct from p_offer then return 'changed'; end if;
  if v_offer.from_user = p_user then return 'not_your_habit'; end if;
  return accept_habit_offer(p_offer, p_day);
end;
$$;

-- Sends a version of a habit's terms. p_seen is the open offer the caller answers (null for none).
-- Sending the other partner's version back unchanged seals it. p_favour is null exactly when the
-- caller believes they are on their own; then the new values are simply theirs to set.
-- outcome: 'sent' | 'sealed' | 'not_found' | 'not_your_habit' | 'changed' | 'limit_exceeded' | 'favour_not_active'
create function send_habit_offer(
  p_habit uuid, p_user uuid, p_seen uuid, p_target int, p_cue text, p_favour uuid, p_note text,
  p_now timestamptz, p_day date
) returns table (outcome text, offer_id uuid)
language plpgsql set search_path = public as $$
declare
  v_habit habits%rowtype;
  v_open habit_offers%rowtype;
  v_owner boolean;
  v_id uuid;
  v_outcome text;
begin
  v_habit := lock_habit(p_habit, p_user);
  if v_habit.id is null or v_habit.status = 'ended' then
    return query select 'not_found'::text, null::uuid; return;
  end if;
  v_owner := v_habit.user_id = p_user;
  if ((select count(*) from members m where m.couple_id = v_habit.couple_id) = 2) <> (p_favour is not null) then
    return query select 'changed'::text, null::uuid; return;
  end if;
  if p_favour is null then
    if not v_owner then return query select 'not_your_habit'::text, null::uuid; return; end if;
    update habits set target = p_target, cue = p_cue where id = p_habit;
    return query select 'sealed'::text, null::uuid; return;
  end if;

  select o.* into v_open from habit_offers o where o.habit_id = p_habit and o.status = 'open';
  if not v_owner and v_open.id is null and (v_habit.status = 'resting' or not v_habit.sealed) then
    return query select 'not_your_habit'::text, null::uuid; return; -- the owner hasn't asked yet
  end if;
  if v_open.id is distinct from p_seen then return query select 'changed'::text, null::uuid; return; end if;

  -- The same version the other partner sealed.
  if v_open.from_user <> p_user and v_open.target = p_target and v_open.cue = p_cue and v_open.favour_id = p_favour then
    v_outcome := accept_habit_offer(v_open.id, p_day);
    return query select case v_outcome when 'ok' then 'sealed' else v_outcome end, v_open.id; return;
  end if;

  perform 1 from favours f
   where f.id = p_favour and f.couple_id = v_habit.couple_id and f.removed_by is null for share;
  if not found then return query select 'favour_not_active'::text, null::uuid; return; end if;
  if v_habit.status = 'resting' then
    if habit_places_used(p_user, v_habit.couple_id) >= 3 then
      return query select 'limit_exceeded'::text, null::uuid; return;
    end if;
    update habits set status = 'waiting' where id = p_habit;
  end if;
  update habit_offers set status = case when from_user = p_user then 'withdrawn' else 'answered' end where id = v_open.id;

  -- What both already agreed on: nothing is left to ask.
  if v_habit.status = 'active' and v_habit.sealed
     and v_habit.target = p_target and v_habit.cue = p_cue and v_habit.favour_id = p_favour then
    return query select 'sealed'::text, null::uuid; return;
  end if;
  insert into habit_offers (habit_id, from_user, target, cue, favour_id, note, sent_at)
  values (p_habit, p_user, p_target, p_cue, p_favour, p_note, p_now) returning id into v_id;
  return query select 'sent'::text, v_id;
end;
$$;

-- Changes that need no seal. p_changes holds only what changes: what, cue, identity,
-- reminder_time (may be null), counts_toward_dream.
-- New wording while the owner's own offer is open replaces that offer (same sent_at), so the partner
-- can't seal words they never saw. While the partner's version is open the wording is fixed: they sealed
-- those words, and accepting it would bring an older cue back.
-- outcome: 'ok' | 'not_found' | 'not_your_habit' | 'answer_first'
create function update_habit(p_habit uuid, p_user uuid, p_changes jsonb, p_day date) returns text
language plpgsql set search_path = public as $$
declare
  v_habit habits%rowtype;
  v_open habit_offers%rowtype;
  v_wording boolean := p_changes ?| array['what', 'cue', 'identity'];
begin
  v_habit := lock_habit(p_habit, p_user);
  if v_habit.id is null or v_habit.status = 'ended' then return 'not_found'; end if;
  if v_habit.user_id <> p_user then return 'not_your_habit'; end if;
  select o.* into v_open from habit_offers o where o.habit_id = p_habit and o.status = 'open';
  if v_wording and v_open.id is not null then
    if v_open.from_user = p_user then
      update habit_offers set status = 'withdrawn' where id = v_open.id;
      insert into habit_offers (habit_id, from_user, target, cue, favour_id, note, sent_at)
      values (p_habit, p_user, v_open.target, coalesce(p_changes ->> 'cue', v_open.cue), v_open.favour_id, v_open.note, v_open.sent_at);
    else
      return 'answer_first';
    end if;
  end if;

  update habits set
    what = coalesce(p_changes ->> 'what', what),
    cue = coalesce(p_changes ->> 'cue', cue),
    identity = coalesce(p_changes ->> 'identity', identity),
    reminder_time = case when p_changes ? 'reminder_time' then (p_changes ->> 'reminder_time')::time else reminder_time end,
    counts_toward_dream = coalesce((p_changes ->> 'counts_toward_dream')::boolean, counts_toward_dream)
  where id = p_habit;
  if (p_changes ->> 'counts_toward_dream')::boolean and v_habit.status = 'active' and v_habit.sealed then
    perform count_habit_this_week(p_habit, p_day);
  end if;
  return 'ok';
end;
$$;

-- An active habit still settles this week as it was; a waiting or resting one is deleted.
-- outcome: 'ok' | 'not_found' | 'not_your_habit'
create function end_habit(p_habit uuid, p_user uuid, p_day date) returns text
language plpgsql set search_path = public as $$
declare
  v_habit habits%rowtype;
begin
  v_habit := lock_habit(p_habit, p_user);
  if v_habit.id is null then return 'not_found'; end if;
  if v_habit.user_id <> p_user then return 'not_your_habit'; end if;
  if v_habit.status in ('waiting', 'resting') then
    delete from habits where id = p_habit;
  elsif v_habit.status = 'active' then
    update habits set status = 'ended', ended_on = p_day where id = p_habit;
    update habit_offers set status = 'withdrawn' where habit_id = p_habit and status = 'open';
  end if;
  return 'ok';
end;
$$;

-- Waiting habits rest 7 days after the last answer.
create function rest_habits(p_couple uuid, p_now timestamptz) returns void
language plpgsql set search_path = public as $$
begin
  perform 1 from couples c where c.id = p_couple for update;
  with expired as (
    update habit_offers o set status = 'expired' from habits h
     where h.id = o.habit_id and h.couple_id = p_couple and h.status = 'waiting'
       and o.status = 'open' and o.sent_at + interval '168 hours' <= p_now
    returning h.id
  )
  update habits set status = 'resting' where id in (select id from expired);
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'lock_habit(uuid, uuid)', 'accept_habit_offer(uuid, date)', 'count_habit_this_week(uuid, date)',
    'seal_habit(uuid, uuid, uuid, date)',
    'send_habit_offer(uuid, uuid, uuid, int, text, uuid, text, timestamptz, date)',
    'update_habit(uuid, uuid, jsonb, date)', 'end_habit(uuid, uuid, date)', 'rest_habits(uuid, timestamptz)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
