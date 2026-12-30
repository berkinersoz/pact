// Row types for the tables the app reads directly (select only, under RLS).
// Mirrors supabase/migrations/*.sql. Dates are 'YYYY-MM-DD', timestamps ISO strings.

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
