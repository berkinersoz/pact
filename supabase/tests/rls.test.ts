import { describe, expect, it } from 'vitest';
import { admin, makeUser, rows, type TestUser } from './helpers';

async function insert(table: string, row: object): Promise<any> {
  const { data, error } = await admin.from(table).insert(row).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data;
}

async function seedCouple(a: TestUser, b: TestUser) {
  const couple = await insert('couples', { timezone: 'Europe/London' });
  await insert('members', { user_id: a.id, couple_id: couple.id, display_name: 'A' });
  await insert('members', { user_id: b.id, couple_id: couple.id, display_name: 'B' });
  return couple.id as string;
}

/** One row in every table of the new rules, all belonging to `a`. */
async function seedGame(coupleId: string, a: TestUser, b: TestUser) {
  const at = '2027-01-04T09:00:00Z';
  const favour = await insert('favours', { couple_id: coupleId, title: 'Tea', approved_by: [a.id, b.id] });
  const dream = await insert('dreams', { couple_id: coupleId, name: 'Lisbon', status: 'active', created_by: a.id });
  await insert('dream_offers', { dream_id: dream.id, from_user: a.id, name: 'Lisbon', steps: 6, picture_kind: 'postcard', postcard: 'lisbon', sent_at: at });
  const habit = await insert('habits', {
    couple_id: coupleId, user_id: a.id, what: 'run', cue: 'at noon', identity: 'a runner', target: 3,
    favour_id: favour.id, status: 'active', sealed: true, active_from: '2027-01-04',
  });
  await insert('habit_offers', { habit_id: habit.id, from_user: a.id, target: 4, cue: 'at noon', favour_id: favour.id, sent_at: at });
  const week = await insert('weeks', {
    couple_id: coupleId, week_start: '2027-01-04', settle_opens_at: '2027-01-10T18:00:00Z', finalize_at: '2027-01-11T12:00:00Z',
  });
  await insert('habit_weeks', { week_id: week.id, habit_id: habit.id, user_id: a.id, first_day: '2027-01-04', target: 3 });
  const checkin = await insert('checkins', { habit_id: habit.id, user_id: a.id, local_date: '2027-01-05' });
  await insert('reactions', { checkin_id: checkin.id, user_id: b.id, emoji: '🔥' });
  await insert('jar_entries', { couple_id: coupleId, week_id: week.id, habit_id: habit.id, favour_id: favour.id, owed_by: a.id, owed_to: b.id });
  return { favour, dream, habit, week, checkin };
}

const GAME_TABLES = ['favours', 'active_favours', 'dreams', 'dream_offers', 'habits', 'habit_offers', 'weeks', 'habit_weeks',
  'checkins', 'reactions', 'jar_entries'];

describe('RLS', () => {
  it('member reads own couple, not another couple', async () => {
    const [a1, b1, a2, b2] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser()]);
    const c1 = await seedCouple(a1, b1);
    await seedCouple(a2, b2);
    const data = await rows(a1.client.from('couples').select('*'));
    expect(data.map((c) => c.id)).toEqual([c1]);
  });

  it('both partners read every table of the game, an outsider reads none of it', async () => {
    const [a, b, x, y] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser()]);
    await seedGame(await seedCouple(a, b), a, b);
    await seedCouple(x, y);
    for (const t of GAME_TABLES) {
      expect(await rows(a.client.from(t).select('*')), `${t} for its owner`).toHaveLength(1);
      expect(await rows(b.client.from(t).select('*')), `${t} for the partner`).toHaveLength(1);
      expect(await rows(x.client.from(t).select('*')), `${t} for an outsider`).toEqual([]);
    }
  });

  it('clients cannot insert, update or delete anything', async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    const c = await seedCouple(a, b);
    const g = await seedGame(c, a, b);
    const attempts: [string, object][] = [
      ['past_members', { couple_id: c, user_id: a.id, display_name: 'A', left_at: '2027-01-04T09:00:00Z' }],
      ['favours', { couple_id: c, title: 'Cake' }],
      ['dreams', { couple_id: c, name: 'Rome' }],
      ['dream_offers', { dream_id: g.dream.id, from_user: b.id, name: 'x', steps: 5, picture_kind: 'postcard', postcard: 'x', sent_at: '2027-01-04T09:00:00Z' }],
      ['habits', { couple_id: c, user_id: a.id, what: 'x', cue: 'x', identity: 'x', target: 1, status: 'waiting' }],
      ['habit_offers', { habit_id: g.habit.id, from_user: b.id, target: 1, cue: 'x', sent_at: '2027-01-04T09:00:00Z' }],
      ['weeks', { couple_id: c, week_start: '2027-02-01', settle_opens_at: '2027-02-07T18:00:00Z', finalize_at: '2027-02-08T12:00:00Z' }],
      ['habit_weeks', { week_id: g.week.id, habit_id: g.habit.id, user_id: a.id, first_day: '2027-01-04', target: 1 }],
      ['checkins', { habit_id: g.habit.id, user_id: a.id, local_date: '2027-01-06' }],
      ['reactions', { checkin_id: g.checkin.id, user_id: a.id, emoji: '🔥' }],
      ['jar_entries', { couple_id: c, week_id: g.week.id, favour_id: g.favour.id }],
      ['week_feelings', { week_id: g.week.id, user_id: a.id, feeling: 'warm' }],
    ];
    for (const [t, row] of attempts) {
      expect((await a.client.from(t).insert(row)).error?.code, t).toBe('42501');
    }
    expect((await a.client.from('weeks').update({ status: 'final' }).eq('id', g.week.id)).error?.code).toBe('42501');
    expect((await a.client.from('checkins').delete().eq('id', g.checkin.id)).error?.code).toBe('42501');
  });

  it('a feeling stays hidden from the partner until both have answered', async () => {
    const [a, b, x] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const g = await seedGame(await seedCouple(a, b), a, b);
    const seen = async (u: TestUser) => (await rows(u.client.from('week_feelings').select('feeling').order('feeling'))).map((r) => r.feeling);
    await insert('week_feelings', { week_id: g.week.id, user_id: a.id, feeling: 'wonderful' });
    expect(await seen(a)).toEqual(['wonderful']);
    expect(await seen(b)).toEqual([]);
    await insert('week_feelings', { week_id: g.week.id, user_id: b.id, feeling: 'steady' });
    expect(await seen(a)).toEqual(['steady', 'wonderful']);
    expect(await seen(b)).toEqual(['steady', 'wonderful']);
    expect(await seen(x)).toEqual([]);
  });

  it('a past member reads the history but cannot upload', async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    const c = await seedCouple(a, b);
    await seedGame(c, a, b);
    await admin.from('members').delete().eq('user_id', a.id);
    await insert('past_members', { couple_id: c, user_id: a.id, display_name: 'A', left_at: '2027-01-06T09:00:00Z' });
    expect(await rows(a.client.from('weeks').select('id'))).toHaveLength(1);
    expect(await rows(a.client.from('past_members').select('user_id'))).toHaveLength(1);
    const up = await a.client.storage.from('proofs').upload(`${c}/${a.id}/p.txt`, new Blob(['x'], { type: 'text/plain' }));
    expect(up.error).not.toBeNull();
  });

  it('the write functions are for the service role only', async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    const g = await seedGame(await seedCouple(a, b), a, b);
    expect((await a.client.rpc('approve_favour', { p_favour: g.favour.id, p_user: b.id })).error?.code).toBe('42501');
  });

  it('proofs bucket: own path only, partner reads, outsider blocked', async () => {
    const [a, b, x] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const c = await seedCouple(a, b);
    const body = new Blob(['x'], { type: 'text/plain' });
    const ok = await a.client.storage.from('proofs').upload(`${c}/${a.id}/p.txt`, body);
    expect(ok.error).toBeNull();
    const spoof = await a.client.storage.from('proofs').upload(`${c}/${b.id}/p.txt`, body);
    expect(spoof.error).not.toBeNull();
    const other = await x.client.storage.from('proofs').upload(`${c}/${x.id}/p.txt`, body);
    expect(other.error).not.toBeNull();
    expect((await b.client.storage.from('proofs').download(`${c}/${a.id}/p.txt`)).error).toBeNull();
    expect((await x.client.storage.from('proofs').download(`${c}/${a.id}/p.txt`)).error).not.toBeNull();
  });
});
