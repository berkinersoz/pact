-- Pact core schema. All writes go through the Edge Function (service role).

create table couples (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  timezone text not null,
  settle_weekday smallint not null default 0 check (settle_weekday between 0 and 6),
  settle_time time not null default '18:00',
  is_premium boolean not null default false
);

create table members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  couple_id uuid not null references couples (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 30),
  created_at timestamptz not null default now()
);
create index members_couple_id_idx on members (couple_id);

create table invites (
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  couple_id uuid not null references couples (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
create index invites_couple_id_idx on invites (couple_id);

create table forfeit_items (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples (id) on delete cascade,
  title text not null,
  is_preset boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  approved_by uuid[] not null default '{}',
  vetoed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index forfeit_items_couple_id_idx on forfeit_items (couple_id);

create table seasons (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples (id) on delete cascade,
  dream_title text not null,
  stamps_needed int not null default 6 check (stamps_needed between 4 and 8),
  first_week_start date not null,
  status text not null default 'active' check (status in ('active', 'earned', 'missed')),
  created_at timestamptz not null default now()
);
create unique index seasons_one_active_per_couple on seasons (couple_id) where status = 'active';

create table pacts (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references couples (id) on delete cascade,
  season_id uuid not null references seasons (id) on delete cascade,
  week_start date not null,
  status text not null check (status in ('draft', 'active', 'settled')),
  activation_date date,
  signed_by uuid[] not null default '{}',
  settle_confirmed_by uuid[] not null default '{}',
  settle_opens_at timestamptz not null,
  finalize_at timestamptz not null,
  stamp boolean,
  settled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (couple_id, week_start)
);
create index pacts_season_id_idx on pacts (season_id);

create table commitments (
  pact_id uuid not null references pacts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  forfeit_item_id uuid references forfeit_items (id) on delete set null,
  primary key (pact_id, user_id)
);

create table habits (
  id uuid primary key default gen_random_uuid(),
  pact_id uuid not null references pacts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  target_per_week int not null check (target_per_week between 1 and 7),
  position int not null,
  created_at timestamptz not null default now()
);
create index habits_pact_id_idx on habits (pact_id);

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

create table rescues (
  id uuid primary key default gen_random_uuid(),
  pact_id uuid not null references pacts (id) on delete cascade,
  rescuer_id uuid not null references auth.users (id) on delete cascade,
  rescued_id uuid not null references auth.users (id) on delete cascade,
  act text not null check (char_length(act) between 1 and 140),
  photo_path text,
  outcome text check (outcome in ('applied', 'unneeded', 'void')),
  created_at timestamptz not null default now(),
  unique (pact_id, rescued_id)
);

create table week_results (
  pact_id uuid not null references pacts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  outcome text not null,
  forfeit_item_id uuid references forfeit_items (id) on delete set null,
  forfeit_status text not null check (forfeit_status in ('none', 'owed', 'served')),
  served_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (pact_id, user_id)
);

create table rescue_debts (
  id uuid primary key default gen_random_uuid(),
  owed_by uuid not null references auth.users (id) on delete cascade,
  owed_to uuid not null references auth.users (id) on delete cascade,
  rescue_id uuid not null references rescues (id) on delete cascade,
  repaid_by_rescue_id uuid references rescues (id) on delete set null,
  created_at timestamptz not null default now()
);
