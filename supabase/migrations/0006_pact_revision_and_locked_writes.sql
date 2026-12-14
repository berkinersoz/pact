-- A pact's content version. Every draft save bumps it; a signature only counts
-- for the revision it was validated against.
alter table pacts add column revision int not null default 0;

-- Replaces the caller's habits and commitment on a draft pact in one
-- transaction, under the pact row lock. Bumps revision and clears signatures.
-- Returns 'ok' | 'not_found' | 'locked' | 'forfeit_not_active'.
create function save_draft(p_pact uuid, p_user uuid, p_habits jsonb, p_forfeit uuid) returns text
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_status text;
begin
  select p.couple_id, p.status into v_couple, v_status
    from pacts p where p.id = p_pact for update;
  if v_couple is null
     or not exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple) then
    return 'not_found';
  end if;
  if v_status <> 'draft' then return 'locked'; end if;

  -- Share-lock the item so a concurrent veto waits for this transaction.
  perform 1 from forfeit_items fi where fi.id = p_forfeit and fi.couple_id = v_couple for share;
  if not exists (select 1 from active_forfeits af where af.id = p_forfeit and af.couple_id = v_couple) then
    return 'forfeit_not_active';
  end if;

  delete from habits where pact_id = p_pact and user_id = p_user;
  insert into habits (pact_id, user_id, title, target_per_week, position)
  select p_pact, p_user, h.value ->> 'title', (h.value ->> 'target_per_week')::int, (h.ord - 1)::int
    from jsonb_array_elements(p_habits) with ordinality as h(value, ord);
  insert into commitments (pact_id, user_id, forfeit_item_id) values (p_pact, p_user, p_forfeit)
    on conflict (pact_id, user_id) do update set forfeit_item_id = excluded.forfeit_item_id;
  update pacts set revision = revision + 1, signed_by = '{}' where id = p_pact;
  return 'ok';
end;
$$;
revoke execute on function save_draft(uuid, uuid, jsonb, uuid) from public, anon, authenticated;

-- Replaces the earlier sign_pact. Locks the pact row and signs only when the
-- pact is still a draft at the revision the caller validated. When the second
-- signature lands it activates the pact (both forfeits must still be active,
-- else signatures are cleared). Returns a row (outcome, status):
-- outcome 'ok' | 'not_found' | 'locked' | 'changed' | 'forfeit_not_active'.
drop function sign_pact(uuid, uuid);
create function sign_pact(p_pact uuid, p_user uuid, p_revision int, p_activation date)
returns table (outcome text, status text)
language plpgsql set search_path = public as $$
declare
  v_couple uuid;
  v_status text;
  v_rev int;
  v_signed uuid[];
  v_members int;
begin
  select p.couple_id, p.status, p.revision, p.signed_by into v_couple, v_status, v_rev, v_signed
    from pacts p where p.id = p_pact for update;
  if v_couple is null
     or not exists (select 1 from members m where m.user_id = p_user and m.couple_id = v_couple) then
    return query select 'not_found'::text, null::text; return;
  end if;
  if v_status <> 'draft' then return query select 'locked'::text, v_status; return; end if;
  if v_rev <> p_revision then return query select 'changed'::text, 'draft'::text; return; end if;

  -- Both forfeits must be active right now; share-lock them so a veto waits.
  perform 1 from forfeit_items fi
   where fi.id in (select c.forfeit_item_id from commitments c where c.pact_id = p_pact) for share;
  select count(*) into v_members from members where couple_id = v_couple;
  if v_members <> 2
     or (select count(*) from commitments c join active_forfeits af
            on af.id = c.forfeit_item_id and af.couple_id = v_couple
          where c.pact_id = p_pact) <> 2 then
    update pacts set signed_by = '{}' where id = p_pact;
    return query select 'forfeit_not_active'::text, 'draft'::text; return;
  end if;

  if not (p_user = any (v_signed)) then v_signed := array_append(v_signed, p_user); end if;
  if (select count(*) from members m where m.couple_id = v_couple and m.user_id = any (v_signed)) = 2 then
    update pacts set signed_by = v_signed, status = 'active', activation_date = p_activation where id = p_pact;
    return query select 'ok'::text, 'active'::text;
  else
    update pacts set signed_by = v_signed where id = p_pact;
    return query select 'ok'::text, 'draft'::text;
  end if;
end;
$$;
revoke execute on function sign_pact(uuid, uuid, int, date) from public, anon, authenticated;
