// Rows as the database returns them, for tests. Each takes the fields that matter to the test.
import type { JarEntry } from './src/queries';
import type { CheckinRow, CoupleRow, DreamOfferRow, DreamRow, FavourRow, HabitOfferRow, HabitRow, HabitWeekRow, MemberRow, WeekFeelingRow, WeekRow } from './src/types';

export const ME = 'u1';
export const SAM = 'u2';
const at = '2026-12-01T10:00:00Z';
const postcard = { picture_kind: 'postcard', postcard: 'lisbon', photo_path: null, photo_x: null, photo_y: null, photo_zoom: null } as const;

export const coupleRow = (o: Partial<CoupleRow> = {}): CoupleRow =>
  ({ id: 'c1', created_at: at, timezone: 'Europe/London', settle_weekday: 0, settle_time: '18:00:00', ended_at: null, ...o });
export const memberRow = (o: Partial<MemberRow> = {}): MemberRow =>
  ({ user_id: ME, couple_id: 'c1', display_name: 'Alex', reminder_time: '19:00:00', notify: { habits: true, checkins: true, favours: true, weeks: true }, created_at: at, ...o });
export const dreamRow = (o: Partial<DreamRow> = {}): DreamRow =>
  ({ id: 'd1', couple_id: 'c1', name: 'A weekend in Lisbon', steps: 8, status: 'active', started_on: '2026-12-01', arrived_on: null, created_by: ME, created_at: at, ...postcard, ...o });
export const offerRow = (o: Partial<DreamOfferRow> = {}): DreamOfferRow =>
  ({ id: 'o1', dream_id: 'd1', from_user: ME, name: 'A weekend in Lisbon', steps: 8, note: null, status: 'open', sent_at: at, ...postcard, ...o });
export const weekRow = (o: Partial<WeekRow> = {}): WeekRow =>
  ({ id: 'w1', couple_id: 'c1', week_start: '2026-12-28', settle_opens_at: '2027-01-03T18:00:00Z', finalize_at: '2027-01-04T12:00:00Z', confirmed_by: [], status: 'open', revision: 0, good: null, dream_id: null, step_number: null, final_at: null, ...o });
export const habitRow = (o: Partial<HabitRow> = {}): HabitRow =>
  ({ id: 'h1', couple_id: 'c1', user_id: ME, what: 'go for a run', cue: 'after work', identity: 'a runner', target: 3, favour_id: 'f1', reminder_time: null, counts_toward_dream: true, status: 'active', sealed: true, active_from: '2026-12-01', ended_on: null, created_at: at, ...o });
export const habitOfferRow = (o: Partial<HabitOfferRow> = {}): HabitOfferRow =>
  ({ id: 'x1', habit_id: 'h1', from_user: ME, target: 3, cue: 'after work', favour_id: 'f1', note: null, status: 'open', sent_at: at, ...o });
export const habitWeekRow = (o: Partial<HabitWeekRow> = {}): HabitWeekRow =>
  ({ week_id: 'w1', habit_id: 'h1', user_id: ME, first_day: '2026-12-28', target: 3, favour_id: 'f1', counts_toward_dream: true, count: null, kept: null, ...o });
export const checkinRow = (local_date: string, o: Partial<CheckinRow> = {}): CheckinRow =>
  ({ id: `k-${o.habit_id ?? 'h1'}-${local_date}`, habit_id: 'h1', user_id: ME, local_date, photo_path: null, created_at: at, ...o });
export const feelingRow = (o: Partial<WeekFeelingRow> = {}): WeekFeelingRow =>
  ({ week_id: 'w1', user_id: ME, feeling: 'warm', best_moment: null, ...o });
export const favourRow = (o: Partial<FavourRow> = {}): FavourRow =>
  ({ id: 'f1', couple_id: 'c1', title: 'Breakfast in bed', is_preset: false, created_by: ME, approved_by: [ME, SAM], removed_by: null, created_at: at, ...o });
export const jarRow = (o: Partial<JarEntry> = {}): JarEntry =>
  ({ id: 'j1', couple_id: 'c1', week_id: 'w1', habit_id: 'h1', favour_id: 'f1', owed_by: ME, owed_to: SAM, status: 'todo', done_at: null, photo_path: null, memory: null, created_at: at, favour: { title: 'Breakfast in bed' }, ...o });
