import { describe, expect, it } from 'vitest';
import { admin, makeUser, type TestUser } from './helpers';

async function seedCouple(a: TestUser, b: TestUser) {
  const { data: couple, error } = await admin.from('couples').insert({ timezone: 'Europe/London' }).select().single();
  if (error) throw error;
  const { error: mErr } = await admin.from('members').insert([
    { user_id: a.id, couple_id: couple.id, display_name: 'A' },
    { user_id: b.id, couple_id: couple.id, display_name: 'B' },
  ]);
  if (mErr) throw mErr;
  return couple.id as string;
}

async function seedPact(coupleId: string) {
  const { data: season, error: sErr } = await admin.from('seasons')
    .insert({ couple_id: coupleId, dream_title: 'Lisbon', stamps_needed: 6, first_week_start: '2026-12-14' }).select().single();
  if (sErr) throw sErr;
  const { data: pact, error } = await admin.from('pacts').insert({
    couple_id: coupleId, season_id: season.id, week_start: '2026-12-14', status: 'active',
    settle_opens_at: '2026-12-20T18:00:00Z', finalize_at: '2026-12-21T12:00:00Z',
  }).select().single();
  if (error) throw error;
  return pact.id as string;
}

describe('RLS', () => {
  it('member reads own couple, not another couple', async () => {
    const [a1, b1, a2, b2] = await Promise.all([makeUser(), makeUser(), makeUser(), makeUser()]);
    const c1 = await seedCouple(a1, b1);
    await seedCouple(a2, b2);
    const { data, error } = await a1.client.from('couples').select('*');
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data![0].id).toBe(c1);
  });

  it('clients cannot write directly', async () => {
    const [a, b] = await Promise.all([makeUser(), makeUser()]);
    const c = await seedCouple(a, b);
    const pactId = await seedPact(c);
    const { data: habit } = await admin.from('habits')
      .insert({ pact_id: pactId, user_id: a.id, title: 'Run', target_per_week: 3, position: 0 }).select().single();
    const ins = await a.client.from('checkins').insert({ habit_id: habit!.id, user_id: a.id, local_date: '2026-12-15' });
    expect(ins.error).not.toBeNull();
    const upd = await a.client.from('pacts').update({ status: 'settled' }).eq('id', pactId).select();
    expect(upd.data ?? []).toHaveLength(0);
    const { data: pact } = await admin.from('pacts').select('status').eq('id', pactId).single();
    expect(pact!.status).toBe('active');
  });

  it('partner can read my check-ins', async () => {
    const [a, b, x] = await Promise.all([makeUser(), makeUser(), makeUser()]);
    const c = await seedCouple(a, b);
    const pactId = await seedPact(c);
    const { data: habit } = await admin.from('habits')
      .insert({ pact_id: pactId, user_id: a.id, title: 'Run', target_per_week: 3, position: 0 }).select().single();
    const { data: ci, error } = await admin.from('checkins')
      .insert({ habit_id: habit!.id, user_id: a.id, local_date: '2026-12-15' }).select().single();
    expect(error).toBeNull();
    const seen = await b.client.from('checkins').select('*').eq('id', ci!.id);
    expect(seen.data).toHaveLength(1);
    const outsider = await x.client.from('checkins').select('*').eq('id', ci!.id);
    expect(outsider.data).toHaveLength(0);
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
