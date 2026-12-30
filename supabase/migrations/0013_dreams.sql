-- Agreeing on a Dream. Works like a habit: an offer is one version, already agreed to by its sender.
-- Every function locks the couple first. A picture travels as jsonb with the picture columns as keys.

create function steps_taken(p_dream uuid) returns int
language sql stable set search_path = public as $$
  select count(*)::int from weeks where dream_id = p_dream and status = 'final' and step_number is not null;
$$;

-- Locks the couple and returns its Dream as it is under that lock, or a null row.
create function lock_dream(p_dream uuid, p_user uuid) returns dreams
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_dream dreams%rowtype;
begin
  select m.couple_id into v_couple from members m where m.user_id = p_user;
  perform 1 from couples c where c.id = v_couple for update;
  select d.* into v_dream from dreams d
   where d.id = p_dream and d.couple_id = v_couple
     and exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple);
  return v_dream;
end;
$$;

-- The caller holds the couple lock. outcome: 'ok' | 'invalid_input' (fewer steps than allowed by now)
create function accept_dream_offer(p_offer uuid, p_day date) returns text
language plpgsql set search_path = public as $$
declare
  v_offer dream_offers%rowtype;
  v_dream dreams%rowtype;
begin
  select o.* into v_offer from dream_offers o where o.id = p_offer;
  select d.* into v_dream from dreams d where d.id = v_offer.dream_id;
  if v_dream.status = 'active' then
    if v_offer.steps <= steps_taken(v_dream.id) then return 'invalid_input'; end if;
    update dreams set steps = v_offer.steps where id = v_dream.id;
  else
    update dreams set name = v_offer.name, steps = v_offer.steps, picture_kind = v_offer.picture_kind,
           postcard = v_offer.postcard, photo_path = v_offer.photo_path, photo_x = v_offer.photo_x,
           photo_y = v_offer.photo_y, photo_zoom = v_offer.photo_zoom, status = 'active', started_on = p_day
     where id = v_dream.id;
  end if;
  update dream_offers set status = 'accepted' where id = p_offer;
  return 'ok';
end;
$$;

-- outcome: 'ok' | 'not_found' | 'changed' | 'not_your_habit' (their own version) | 'invalid_input'
create function agree_dream(p_dream uuid, p_user uuid, p_offer uuid, p_day date) returns text
language plpgsql set search_path = public as $$
declare
  v_dream dreams%rowtype;
  v_offer dream_offers%rowtype;
begin
  v_dream := lock_dream(p_dream, p_user);
  if v_dream.id is null then return 'not_found'; end if;
  select o.* into v_offer from dream_offers o where o.dream_id = p_dream and o.status = 'open';
  if v_offer.id is distinct from p_offer then return 'changed'; end if;
  if v_offer.from_user = p_user then return 'not_your_habit'; end if;
  return accept_dream_offer(p_offer, p_day);
end;
$$;

-- Sends a version of a Dream. p_seen is the open offer the caller answers (null for none). Sending the
-- partner's version back unchanged agrees to it. On a running Dream only the number of steps counts.
-- outcome: 'sent' | 'agreed' | 'not_found' | 'partner_missing' | 'dream_exists' | 'changed' | 'invalid_input'
create function send_dream_offer(
  p_dream uuid, p_user uuid, p_seen uuid, p_name text, p_steps int, p_picture jsonb, p_note text,
  p_now timestamptz, p_day date
) returns table (outcome text, offer_id uuid)
language plpgsql set search_path = public as $$
declare
  v_dream dreams%rowtype;
  v_open dream_offers%rowtype;
  v_new dream_offers%rowtype;
  v_outcome text;
begin
  v_dream := lock_dream(p_dream, p_user);
  if v_dream.id is null or v_dream.status in ('arrived', 'stopped') then
    return query select 'not_found'::text, null::uuid; return;
  end if;
  if (select count(*) from members m where m.couple_id = v_dream.couple_id) < 2 then
    return query select 'partner_missing'::text, null::uuid; return;
  end if;
  if v_dream.status = 'saved' and exists (
       select 1 from dreams d where d.couple_id = v_dream.couple_id and d.status in ('waiting', 'active')) then
    return query select 'dream_exists'::text, null::uuid; return;
  end if;
  select o.* into v_open from dream_offers o where o.dream_id = p_dream and o.status = 'open';
  if v_open.id is distinct from p_seen then return query select 'changed'::text, null::uuid; return; end if;
  if v_dream.status = 'active' and p_steps <= steps_taken(p_dream) then
    return query select 'invalid_input'::text, null::uuid; return;
  end if;

  if v_dream.status = 'active' then
    v_new := jsonb_populate_record(null::dream_offers, to_jsonb(v_dream));
  else
    v_new := jsonb_populate_record(null::dream_offers, p_picture);
    v_new.name := p_name;
  end if;
  v_new.id := gen_random_uuid();
  v_new.dream_id := p_dream;
  v_new.from_user := p_user;
  v_new.steps := p_steps;
  v_new.note := p_note;
  v_new.status := 'open';
  v_new.sent_at := p_now;

  -- The same version the partner agreed to. (On a running Dream a rename since then doesn't matter.)
  if v_open.from_user <> p_user and v_open.steps = v_new.steps and (v_dream.status = 'active' or
       (v_open.name, v_open.picture_kind, v_open.postcard, v_open.photo_path, v_open.photo_x, v_open.photo_y, v_open.photo_zoom)
       is not distinct from
       (v_new.name, v_new.picture_kind, v_new.postcard, v_new.photo_path, v_new.photo_x, v_new.photo_y, v_new.photo_zoom)) then
    v_outcome := accept_dream_offer(v_open.id, p_day);
    return query select case v_outcome when 'ok' then 'agreed' else v_outcome end, v_open.id; return;
  end if;

  update dream_offers set status = case when from_user = p_user then 'withdrawn' else 'answered' end where id = v_open.id;
  -- The number of steps both already agreed on: nothing is left to ask.
  if v_dream.status = 'active' and v_dream.steps = p_steps then
    return query select 'agreed'::text, null::uuid; return;
  end if;
  insert into dream_offers values (v_new.*);
  if v_dream.status = 'saved' then
    update dreams set status = 'waiting', name = v_new.name, steps = v_new.steps, picture_kind = v_new.picture_kind,
           postcard = v_new.postcard, photo_path = v_new.photo_path, photo_x = v_new.photo_x,
           photo_y = v_new.photo_y, photo_zoom = v_new.photo_zoom
     where id = p_dream;
  end if;
  return query select 'sent'::text, v_new.id;
end;
$$;

-- Deletes a Dream nobody has started: a saved one, or the caller's own while it waits.
-- outcome: 'ok' | 'not_found' | 'not_your_habit'
create function discard_dream(p_dream uuid, p_user uuid) returns text
language plpgsql set search_path = public as $$
declare
  v_dream dreams%rowtype;
begin
  v_dream := lock_dream(p_dream, p_user);
  if v_dream.id is null or v_dream.status not in ('saved', 'waiting') then return 'not_found'; end if;
  if v_dream.status = 'waiting' and v_dream.created_by is distinct from p_user then return 'not_your_habit'; end if;
  delete from dreams where id = p_dream;
  return 'ok';
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'steps_taken(uuid)', 'lock_dream(uuid, uuid)', 'accept_dream_offer(uuid, date)', 'agree_dream(uuid, uuid, uuid, date)',
    'send_dream_offer(uuid, uuid, uuid, text, int, jsonb, text, timestamptz, date)', 'discard_dream(uuid, uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end
$$;
