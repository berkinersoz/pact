-- Read-only RLS for clients; all writes use the service role (bypasses RLS).

create function is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where couple_id = c and user_id = auth.uid());
$$;

create function my_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from members where user_id = auth.uid();
$$;

revoke all on function is_member(uuid), my_couple_id() from public;
grant execute on function is_member(uuid), my_couple_id() to authenticated, service_role;

alter table couples enable row level security;
alter table members enable row level security;
alter table invites enable row level security;
alter table forfeit_items enable row level security;
alter table seasons enable row level security;
alter table pacts enable row level security;
alter table commitments enable row level security;
alter table habits enable row level security;
alter table checkins enable row level security;
alter table reactions enable row level security;
alter table rescues enable row level security;
alter table week_results enable row level security;
alter table rescue_debts enable row level security;

-- Clients never write directly and anon reads nothing.
revoke all on couples, members, invites, forfeit_items, seasons, pacts, commitments,
  habits, checkins, reactions, rescues, week_results, rescue_debts from anon;
revoke insert, update, delete, truncate on couples, members, invites, forfeit_items, seasons,
  pacts, commitments, habits, checkins, reactions, rescues, week_results, rescue_debts from authenticated;

create policy couples_select on couples for select to authenticated using (is_member(id));
create policy members_select on members for select to authenticated using (is_member(couple_id));
create policy invites_select on invites for select to authenticated using (is_member(couple_id));
create policy forfeit_items_select on forfeit_items for select to authenticated using (is_member(couple_id));
create policy seasons_select on seasons for select to authenticated using (is_member(couple_id));
create policy pacts_select on pacts for select to authenticated using (is_member(couple_id));

create policy commitments_select on commitments for select to authenticated
  using (exists (select 1 from pacts p where p.id = commitments.pact_id and is_member(p.couple_id)));
create policy habits_select on habits for select to authenticated
  using (exists (select 1 from pacts p where p.id = habits.pact_id and is_member(p.couple_id)));
create policy checkins_select on checkins for select to authenticated
  using (exists (select 1 from habits h join pacts p on p.id = h.pact_id
                 where h.id = checkins.habit_id and is_member(p.couple_id)));
create policy reactions_select on reactions for select to authenticated
  using (exists (select 1 from checkins c join habits h on h.id = c.habit_id join pacts p on p.id = h.pact_id
                 where c.id = reactions.checkin_id and is_member(p.couple_id)));
create policy rescues_select on rescues for select to authenticated
  using (exists (select 1 from pacts p where p.id = rescues.pact_id and is_member(p.couple_id)));
create policy week_results_select on week_results for select to authenticated
  using (exists (select 1 from pacts p where p.id = week_results.pact_id and is_member(p.couple_id)));
create policy rescue_debts_select on rescue_debts for select to authenticated
  using (exists (select 1 from rescues r join pacts p on p.id = r.pact_id
                 where r.id = rescue_debts.rescue_id and is_member(p.couple_id)));

-- Private proof-photo bucket: paths are <couple_id>/<user_id>/<file>.
insert into storage.buckets (id, name, public) values ('proofs', 'proofs', false)
on conflict (id) do nothing;

create policy proofs_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'proofs'
    and (storage.foldername(name))[1] = my_couple_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

create policy proofs_select on storage.objects for select to authenticated
  using (bucket_id = 'proofs' and (storage.foldername(name))[1] = my_couple_id()::text);
