// Row types for the tables the app reads directly (select only, under RLS).
// Mirrors supabase/migrations/*.sql. Dates are 'YYYY-MM-DD', timestamps ISO strings.

import type { Outcome } from '@pact/core';

export type Uuid = string;
export type IsoDate = string;
export type Timestamp = string;

export type CoupleRow = {
  id: Uuid;
  created_at: Timestamp;
  timezone: string;
  settle_weekday: number; // 0..6, 0 = Sunday
  settle_time: string; // Postgres time, 'HH:MM:SS'
  is_premium: boolean;
};

export type MemberRow = {
  user_id: Uuid;
  couple_id: Uuid;
  display_name: string;
  created_at: Timestamp;
};

export type InviteRow = {
  code: string;
  couple_id: Uuid;
  created_by: Uuid;
  created_at: Timestamp;
  expires_at: Timestamp;
  used_at: Timestamp | null;
};

export type ForfeitItemRow = {
  id: Uuid;
  couple_id: Uuid;
  title: string;
  is_preset: boolean;
  created_by: Uuid | null;
  approved_by: Uuid[];
  vetoed_by: Uuid | null;
  created_at: Timestamp;
};

/** The `active_forfeits` view: approved by both partners and not vetoed. */
export type ActiveForfeitRow = { couple_id: Uuid; id: Uuid; title: string };

export type SeasonStatus = 'active' | 'earned' | 'missed';
export type SeasonRow = {
  id: Uuid;
  couple_id: Uuid;
  dream_title: string;
  stamps_needed: number;
  first_week_start: IsoDate;
  status: SeasonStatus;
  created_at: Timestamp;
};

export type PactStatus = 'draft' | 'active' | 'settled';
export type PactRow = {
  id: Uuid;
  couple_id: Uuid;
  season_id: Uuid;
  week_start: IsoDate;
  status: PactStatus;
  revision: number;
  activation_date: IsoDate | null;
  signed_by: Uuid[];
  settle_confirmed_by: Uuid[];
  settle_opens_at: Timestamp;
  finalize_at: Timestamp;
  stamp: boolean | null;
  settled_at: Timestamp | null;
  created_at: Timestamp;
};

export type CommitmentRow = { pact_id: Uuid; user_id: Uuid; forfeit_item_id: Uuid | null };

export type HabitRow = {
  id: Uuid;
  pact_id: Uuid;
  user_id: Uuid;
  title: string;
  target_per_week: number;
  position: number;
  created_at: Timestamp;
};

export type CheckinRow = {
  id: Uuid;
  habit_id: Uuid;
  user_id: Uuid;
  local_date: IsoDate;
  photo_path: string | null;
  created_at: Timestamp;
};

export type ReactionEmoji = '❤️' | '🔥' | '👏' | '😂' | '💪';
export type ReactionRow = { checkin_id: Uuid; user_id: Uuid; emoji: ReactionEmoji; created_at: Timestamp };

export type RescueOutcome = 'applied' | 'unneeded' | 'void';
export type RescueRow = {
  id: Uuid;
  pact_id: Uuid;
  rescuer_id: Uuid;
  rescued_id: Uuid;
  act: string;
  photo_path: string | null;
  outcome: RescueOutcome | null;
  created_at: Timestamp;
};

export type ForfeitStatus = 'none' | 'owed' | 'served';
export type WeekResultRow = {
  pact_id: Uuid;
  user_id: Uuid;
  outcome: Outcome;
  forfeit_item_id: Uuid | null;
  forfeit_status: ForfeitStatus;
  served_at: Timestamp | null;
  created_at: Timestamp;
};

export type RescueDebtRow = {
  id: Uuid;
  owed_by: Uuid;
  owed_to: Uuid;
  rescue_id: Uuid;
  repaid_by_rescue_id: Uuid | null;
  created_at: Timestamp;
};
