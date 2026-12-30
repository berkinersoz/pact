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
  /** Set when a partner left: a read-only archive. */
  ended_at: Timestamp | null;
};

export type MemberRow = {
  user_id: Uuid;
  couple_id: Uuid;
  display_name: string;
  reminder_time: string; // 'HH:MM:SS'
  notify: { habits: boolean; checkins: boolean; favours: boolean; weeks: boolean };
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

export type FavourRow = {
  id: Uuid;
  couple_id: Uuid;
  title: string;
  is_preset: boolean;
  created_by: Uuid | null;
  approved_by: Uuid[];
  removed_by: Uuid | null;
  created_at: Timestamp;
};

export type PastMemberRow = { couple_id: Uuid; user_id: Uuid; display_name: string; left_at: Timestamp };

/** What is agreed now. What a certain week was held to is in HabitWeekRow. */
export type HabitRow = {
  id: Uuid;
  couple_id: Uuid;
  user_id: Uuid;
  what: string;
  cue: string;
  identity: string;
  target: number; // 1..7 a week
  favour_id: Uuid | null;
  reminder_time: string | null; // 'HH:MM:SS'
  counts_toward_dream: boolean;
  status: 'waiting' | 'active' | 'resting' | 'ended';
  /** By both partners. False for a habit started before the partner joined. */
  sealed: boolean;
  active_from: IsoDate | null;
  ended_on: IsoDate | null;
  created_at: Timestamp;
};

export type OfferStatus = 'open' | 'accepted' | 'answered' | 'withdrawn' | 'expired';

/** One version of a habit's terms, already sealed by `from_user`. */
export type HabitOfferRow = {
  id: Uuid;
  habit_id: Uuid;
  from_user: Uuid;
  target: number;
  cue: string;
  favour_id: Uuid | null;
  note: string | null;
  status: OfferStatus;
  sent_at: Timestamp;
};

/** `postcard` is set for a postcard; the photo columns for a photo (centre 0..1, zoom 1..4). */
export type PictureColumns = {
  picture_kind: 'postcard' | 'photo';
  postcard: string | null;
  photo_path: string | null;
  photo_x: number | null;
  photo_y: number | null;
  photo_zoom: number | null;
};

export type DreamRow = PictureColumns & {
  id: Uuid;
  couple_id: Uuid;
  name: string;
  steps: number; // 4..12
  status: 'saved' | 'waiting' | 'active' | 'arrived' | 'stopped';
  started_on: IsoDate | null;
  arrived_on: IsoDate | null;
  created_by: Uuid | null;
  created_at: Timestamp;
};

/** One version of a Dream, already agreed to by `from_user`. */
export type DreamOfferRow = PictureColumns & {
  id: Uuid;
  dream_id: Uuid;
  from_user: Uuid;
  name: string;
  steps: number;
  note: string | null;
  status: OfferStatus;
  sent_at: Timestamp;
};

export type WeekRow = {
  id: Uuid;
  couple_id: Uuid;
  week_start: IsoDate;
  settle_opens_at: Timestamp;
  finalize_at: Timestamp;
  confirmed_by: Uuid[];
  status: 'open' | 'final';
  revision: number;
  /** Null until final. */
  good: boolean | null;
  dream_id: Uuid | null;
  step_number: number | null;
  final_at: Timestamp | null;
};

/** A habit's agreed values for one week. `count` and `kept` are null until the week is final. */
export type HabitWeekRow = {
  week_id: Uuid;
  habit_id: Uuid;
  user_id: Uuid;
  first_day: IsoDate;
  target: number;
  favour_id: Uuid | null;
  counts_toward_dream: boolean;
  count: number | null;
  kept: boolean | null;
};

export type CheckinRow = {
  id: Uuid;
  habit_id: Uuid;
  user_id: Uuid;
  local_date: IsoDate;
  photo_path: string | null;
  created_at: Timestamp;
};

export type ReactionRow = { checkin_id: Uuid; user_id: Uuid; emoji: string; created_at: Timestamp };

export type JarEntryRow = {
  id: Uuid;
  couple_id: Uuid;
  week_id: Uuid;
  habit_id: Uuid | null;
  favour_id: Uuid;
  /** Null when that person deleted their account. */
  owed_by: Uuid | null;
  owed_to: Uuid | null;
  status: 'todo' | 'done';
  done_at: Timestamp | null;
  photo_path: string | null;
  memory: string | null;
  created_at: Timestamp;
};

/** The partner's row can be read once you have answered too. */
export type WeekFeelingRow = {
  week_id: Uuid;
  user_id: Uuid;
  feeling: 'heavy' | 'bumpy' | 'steady' | 'warm' | 'wonderful';
  best_moment: string | null;
};
