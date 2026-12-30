-- The new rules: habits that carry over, one favour per habit, and a Dream of 4 to 12 steps.
-- Removes the first plan's game. No old data is converted, so stop if there is any.
do $$
begin
  if exists (select 1 from pacts) then
    raise exception 'first-plan data found: reset or export it before 0010';
  end if;
end
$$;

drop function save_draft(uuid, uuid, jsonb, uuid);
drop function sign_pact(uuid, uuid, int, date);
drop function confirm_settle(uuid, uuid);
drop function finalize_pact(uuid, jsonb);
drop function check_in(uuid, uuid, date, text);
drop function undo_check_in(uuid);
drop function rescue_insert(uuid, uuid, uuid, text, text);
drop function open_pact_photo_paths(uuid);
drop function delete_account_data(uuid);
drop function approve_forfeit(uuid, uuid);
drop view active_forfeits;
drop table rescue_debts, week_results, rescues, reactions, checkins, habits, commitments, pacts, seasons cascade;

-- People and couples -------------------------------------------------------

-- Set when a partner left: the couple is a read-only archive from then on.
alter table couples add column ended_at timestamptz;

alter table members
  add column reminder_time time not null default '19:00',
  add column notify jsonb not null default '{"habits":true,"checkins":true,"favours":true,"weeks":true}'
    check (jsonb_typeof(notify) = 'object');

-- Who a couple's archive belongs to.
create table past_members (
  couple_id uuid not null references couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  left_at timestamptz not null,
  primary key (couple_id, user_id)
);
create index past_members_user_id_idx on past_members (user_id);

-- Favours ------------------------------------------------------------------

alter table forfeit_items rename to favours;
alter table favours rename column vetoed_by to removed_by;
alter table favours rename constraint forfeit_items_pkey to favours_pkey;
alter table favours rename constraint forfeit_items_couple_id_fkey to favours_couple_id_fkey;
alter table favours rename constraint forfeit_items_created_by_fkey to favours_created_by_fkey;
alter table favours rename constraint forfeit_items_vetoed_by_fkey to favours_removed_by_fkey;
alter index forfeit_items_couple_id_idx rename to favours_couple_id_idx;
alter policy forfeit_items_select on favours rename to favours_select;
alter table favours add constraint favours_title_length check (char_length(title) between 1 and 40);

-- Dreams -------------------------------------------------------------------

create table dreams (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  steps int not null default 8 check (steps between 4 and 12),
  picture_kind text not null default 'postcard' check (picture_kind in ('postcard', 'photo')),
  postcard text default 'lisbon',
  photo_path text,
  photo_x real,
  photo_y real,
  photo_zoom real,
  status text not null default 'saved' check (status in ('saved', 'waiting', 'active', 'arrived', 'stopped')),
  started_on date,
  arrived_on date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (case picture_kind when 'postcard' then postcard is not null else photo_path is not null end)
);
create index dreams_couple_id_idx on dreams (couple_id);
create unique index dreams_one_active on dreams (couple_id) where status = 'active';
create unique index dreams_one_waiting on dreams (couple_id) where status = 'waiting';

-- One version of a Dream, already agreed to by its sender.
create table dream_offers (
  id uuid primary key default gen_random_uuid(),
  dream_id uuid not null references dreams (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  steps int not null check (steps between 4 and 12),
  picture_kind text not null check (picture_kind in ('postcard', 'photo')),
  postcard text,
  photo_path text,
  photo_x real,
  photo_y real,
  photo_zoom real,
  note text check (char_length(note) between 1 and 80),
  status text not null default 'open' check (status in ('open', 'accepted', 'answered', 'withdrawn', 'expired')),
  sent_at timestamptz not null
);
create unique index dream_offers_one_open on dream_offers (dream_id) where status = 'open';
create index dream_offers_dream_id_idx on dream_offers (dream_id);

-- Habits -------------------------------------------------------------------

-- A habit row holds the values both partners agreed on (or the owner's own, before a partner joins).
create table habits (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  what text not null check (char_length(what) between 1 and 40),
  cue text not null check (char_length(cue) between 1 and 40),
  identity text not null check (char_length(identity) between 1 and 40),
  target int not null check (target between 1 and 7),
  favour_id uuid references favours (id) on delete set null,
  reminder_time time,
  counts_toward_dream boolean not null default false,
  status text not null check (status in ('waiting', 'active', 'resting', 'ended')),
  sealed boolean not null default false, -- by both partners
  active_from date,
  ended_on date,
  created_at timestamptz not null default now(),
  check (status <> 'active' or active_from is not null)
);
create index habits_couple_id_idx on habits (couple_id);
create index habits_user_id_idx on habits (user_id);

-- One version of a habit's terms, already sealed by its sender.
create table habit_offers (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references habits (id) on delete cascade,
  from_user uuid not null references auth.users (id) on delete cascade,
  target int not null check (target between 1 and 7),
  cue text not null check (char_length(cue) between 1 and 40),
  favour_id uuid references favours (id) on delete set null,
  note text check (char_length(note) between 1 and 80),
  status text not null default 'open' check (status in ('open', 'accepted', 'answered', 'withdrawn', 'expired')),
  sent_at timestamptz not null
);
create unique index habit_offers_one_open on habit_offers (habit_id) where status = 'open';
create index habit_offers_habit_id_idx on habit_offers (habit_id);

-- Weeks --------------------------------------------------------------------

create table weeks (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples (id) on delete cascade,
  week_start date not null,
  settle_opens_at timestamptz not null,
  finalize_at timestamptz not null,
  confirmed_by uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'final')),
  -- Goes up with every change a settlement is worked out from.
  revision int not null default 0,
  good boolean,
  dream_id uuid references dreams (id) on delete set null,
  step_number int,
  final_at timestamptz,
  unique (couple_id, week_start),
  -- Gaps are fine (after a new settle day); two weeks never share a date.
  constraint weeks_no_overlap exclude using gist (couple_id with =, daterange(week_start, week_start + 7) with &&)
);
create index weeks_dream_id_idx on weeks (dream_id);
create index weeks_open_idx on weeks (couple_id) where status = 'open';

-- A habit's agreed values as they were for one week, and how it went.
create table habit_weeks (
  week_id uuid not null references weeks (id) on delete cascade,
  habit_id uuid not null references habits (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  first_day date not null,
  target int not null check (target between 1 and 7),
  favour_id uuid references favours (id) on delete set null,
  counts_toward_dream boolean not null default false,
  count int,
  kept boolean,
  primary key (week_id, habit_id)
);
create index habit_weeks_habit_id_idx on habit_weeks (habit_id);

create table checkins (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references habits (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  local_date date not null,
  photo_path text,
  created_at timestamptz not null default now(),
  unique (habit_id, local_date)
);

create table reactions (
  checkin_id uuid primary key references checkins (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  emoji text not null check (emoji in ('❤️', '🔥', '👏', '😂', '💪')),
  created_at timestamptz not null default now()
);

create table jar_entries (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples (id) on delete cascade,
  week_id uuid not null references weeks (id) on delete cascade,
  habit_id uuid references habits (id) on delete set null,
  favour_id uuid not null references favours (id) on delete cascade,
  owed_by uuid references auth.users (id) on delete set null,
  owed_to uuid references auth.users (id) on delete set null,
  status text not null default 'todo' check (status in ('todo', 'done')),
  done_at timestamptz,
  photo_path text,
  memory text check (char_length(memory) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (week_id, habit_id),
  check ((status = 'done') = (done_at is not null))
);
create index jar_entries_couple_id_idx on jar_entries (couple_id);

create table week_feelings (
  week_id uuid not null references weeks (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  feeling text not null check (feeling in ('heavy', 'bumpy', 'steady', 'warm', 'wonderful')),
  best_moment text check (char_length(best_moment) between 1 and 80),
  primary key (week_id, user_id)
);

-- Reading ------------------------------------------------------------------

-- Current and past members: someone who left keeps reading that couple's history.
-- `my_couple_id` stays the current couple only, so nobody can upload to an archive.
create or replace function is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where couple_id = c and user_id = auth.uid())
      or exists (select 1 from past_members where couple_id = c and user_id = auth.uid());
$$;

-- Whether the caller has said how a week felt. Security definer: week_feelings' own policy uses it.
create function has_answered(w uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from week_feelings where week_id = w and user_id = auth.uid());
$$;
revoke execute on function has_answered(uuid) from public, anon;
grant execute on function has_answered(uuid) to authenticated, service_role;

create view active_favours with (security_invoker = true) as
select f.couple_id, f.id, f.title
from favours f
where f.removed_by is null
  and (select count(*) from members m where m.couple_id = f.couple_id) = 2
  and not exists (
    select 1 from members m where m.couple_id = f.couple_id and m.user_id <> all (f.approved_by)
  );
revoke all on active_favours from anon, authenticated;
grant select on active_favours to authenticated, service_role;

do $$
declare
  t text;
begin
  foreach t in array array['past_members', 'dreams', 'dream_offers', 'habits', 'habit_offers', 'weeks',
                           'habit_weeks', 'checkins', 'reactions', 'jar_entries', 'week_feelings'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant select on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
  foreach t in array array['past_members', 'dreams', 'habits', 'weeks', 'jar_entries'] loop
    execute format('create policy %I on %I for select to authenticated using (is_member(couple_id))', t || '_select', t);
  end loop;
end
$$;

create policy dream_offers_select on dream_offers for select to authenticated
  using (exists (select 1 from dreams d where d.id = dream_offers.dream_id and is_member(d.couple_id)));
create policy habit_offers_select on habit_offers for select to authenticated
  using (exists (select 1 from habits h where h.id = habit_offers.habit_id and is_member(h.couple_id)));
create policy habit_weeks_select on habit_weeks for select to authenticated
  using (exists (select 1 from weeks w where w.id = habit_weeks.week_id and is_member(w.couple_id)));
create policy checkins_select on checkins for select to authenticated
  using (exists (select 1 from habits h where h.id = checkins.habit_id and is_member(h.couple_id)));
create policy reactions_select on reactions for select to authenticated
  using (exists (select 1 from checkins c join habits h on h.id = c.habit_id
                 where c.id = reactions.checkin_id and is_member(h.couple_id)));
-- Your own answer always; your partner's once you have answered too.
create policy week_feelings_select on week_feelings for select to authenticated
  using (user_id = auth.uid() or (has_answered(week_id)
         and exists (select 1 from weeks w where w.id = week_feelings.week_id and is_member(w.couple_id))));

-- Writing ------------------------------------------------------------------

-- Atomic, idempotent approval. No row when the favour is not in the user's couple.
create function approve_favour(p_favour uuid, p_user uuid)
returns table (active boolean) language plpgsql set search_path = public as $$
begin
  update favours f
     set approved_by = case when p_user = any (f.approved_by) then f.approved_by else array_append(f.approved_by, p_user) end
   where f.id = p_favour and f.couple_id = (select m.couple_id from members m where m.user_id = p_user);
  if not found then return; end if;
  return query select exists (select 1 from active_favours af where af.id = p_favour);
end;
$$;
revoke execute on function approve_favour(uuid, uuid) from public, anon, authenticated;
grant execute on function approve_favour(uuid, uuid) to service_role;
