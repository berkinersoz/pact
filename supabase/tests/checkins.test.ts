import { describe, expect, it } from 'vitest';
import { admin, callApi, makeActivePact, makeUser } from './helpers';

const THU = new Date('2027-01-07T12:00:00Z');
const FRI = new Date('2027-01-08T12:00:00Z');

describe('checkIn', () => {
  it('check-in counts toward target', async () => {
    const { a, habitA } = await makeActivePact({ targetA: 3 });
    const r1 = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    expect(r1.status).toBe(200);
    expect(r1.body.data).toMatchObject({ count: 1, target: 3 });
    const r2 = await callApi(a.client, 'checkIn', { habitId: habitA, localDate: '2027-01-06' }, { now: THU });
    expect(r2.body.data).toMatchObject({ count: 2, target: 3 });
    const { data } = await admin.from('checkins').select('local_date').eq('habit_id', habitA);
    expect(data!.map((d) => d.local_date).sort()).toEqual(['2027-01-06', '2027-01-07']);
  });

  it('same habit same day twice -> one row, both 200, count 1', async () => {
    const { a, habitA } = await makeActivePact();
    const r1 = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    const r2 = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    expect([r1.status, r2.status]).toEqual([200, 200]);
    expect(r2.body.data.checkinId).toBe(r1.body.data.checkinId);
    expect(r2.body.data.count).toBe(1);
  });

  it('simultaneous taps -> one row, all 200', async () => {
    const { a, habitA } = await makeActivePact();
    const rs = await Promise.all(Array.from({ length: 5 }, () => callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU })));
    expect(rs.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(new Set(rs.map((r) => r.body.data.checkinId)).size).toBe(1);
    expect(rs.every((r) => r.body.data.count === 1)).toBe(true);
    const { count } = await admin.from('checkins').select('id', { count: 'exact', head: true }).eq('habit_id', habitA);
    expect(count).toBe(1);
  });

  it('duplicate adds the photo when the existing check-in had none', async () => {
    const { a, coupleId, habitA } = await makeActivePact();
    const path = `${coupleId}/${a.id}/p1.jpg`;
    const r1 = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    await callApi(a.client, 'checkIn', { habitId: habitA, photoPath: path }, { now: THU });
    const { data } = await admin.from('checkins').select('photo_path').eq('id', r1.body.data.checkinId).single();
    expect(data!.photo_path).toBe(path);
  });

  it('date before activation -> 400 date_out_of_range', async () => {
    const { a, habitA } = await makeActivePact();
    const r = await callApi(a.client, 'checkIn', { habitId: habitA, localDate: '2027-01-03' }, { now: THU });
    expect([r.status, r.body.code]).toEqual([400, 'date_out_of_range']);
  });

  it('future date -> 400 date_out_of_range', async () => {
    const { a, habitA } = await makeActivePact();
    const r = await callApi(a.client, 'checkIn', { habitId: habitA, localDate: '2027-01-08' }, { now: THU });
    expect([r.status, r.body.code]).toEqual([400, 'date_out_of_range']);
  });

  it("partner's habit -> 403 not_your_habit", async () => {
    const { a, habitB } = await makeActivePact();
    const r = await callApi(a.client, 'checkIn', { habitId: habitB }, { now: THU });
    expect([r.status, r.body.code]).toEqual([403, 'not_your_habit']);
  });

  it("another couple's habit -> 404 not_found", async () => {
    const { a } = await makeActivePact();
    const other = await makeActivePact();
    const r = await callApi(a.client, 'checkIn', { habitId: other.habitA }, { now: THU });
    expect([r.status, r.body.code]).toEqual([404, 'not_found']);
  });

  it("after the pact's finalize_at -> 409 week_finalized", async () => {
    const { a, habitA, pactId } = await makeActivePact();
    const { data } = await admin.from('pacts').select('finalize_at').eq('id', pactId).single();
    const at = new Date(data!.finalize_at);
    const r = await callApi(a.client, 'checkIn', { habitId: habitA, localDate: '2027-01-10' }, { now: at });
    expect([r.status, r.body.code]).toEqual([409, 'week_finalized']);
    const before = await callApi(a.client, 'checkIn', { habitId: habitA, localDate: '2027-01-10' }, { now: new Date(at.getTime() - 60_000) });
    expect(before.status).toBe(200);
  });

  it('settled pact -> 409 week_finalized', async () => {
    const { a, habitA, pactId } = await makeActivePact();
    await admin.from('pacts').update({ status: 'settled' }).eq('id', pactId);
    const r = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    expect([r.status, r.body.code]).toEqual([409, 'week_finalized']);
  });

  it('draft pact -> 409 pact_locked', async () => {
    const { a, habitA, pactId } = await makeActivePact();
    await admin.from('pacts').update({ status: 'draft' }).eq('id', pactId);
    const r = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    expect([r.status, r.body.code]).toEqual([409, 'pact_locked']);
  });

  it("photo path in another couple's folder -> 400 invalid_input", async () => {
    const { a, habitA, coupleId } = await makeActivePact();
    const bad = [
      `${crypto.randomUUID()}/${a.id}/x.jpg`,
      `${coupleId}/${crypto.randomUUID()}/x.jpg`,
      `${coupleId}/${a.id}/../x.jpg`,
      `${coupleId}/${a.id}/`,
      `${coupleId}/${a.id}x/y.jpg`,
    ];
    for (const photoPath of bad) {
      const r = await callApi(a.client, 'checkIn', { habitId: habitA, photoPath }, { now: THU });
      expect([r.status, r.body.code], photoPath).toEqual([400, 'invalid_input']);
    }
    const ok = await callApi(a.client, 'checkIn', { habitId: habitA, photoPath: `${coupleId}/${a.id}/x.jpg` }, { now: THU });
    expect(ok.status).toBe(200);
  });

  it('solo user -> 403 not_in_couple', async () => {
    const u = await makeUser();
    const r = await callApi(u.client, 'checkIn', { habitId: crypto.randomUUID() }, { now: THU });
    expect([r.status, r.body.code]).toEqual([403, 'not_in_couple']);
  });
});

describe('undoCheckIn', () => {
  it('undo removes it and count drops', async () => {
    const { a, habitA } = await makeActivePact();
    const c1 = await callApi(a.client, 'checkIn', { habitId: habitA, localDate: '2027-01-06' }, { now: THU });
    const c2 = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    expect(c2.body.data.count).toBe(2);
    const u = await callApi(a.client, 'undoCheckIn', { checkinId: c2.body.data.checkinId }, { now: THU });
    expect(u.body).toEqual({ ok: true, data: { count: 1 } });
    const { data } = await admin.from('checkins').select('id').eq('habit_id', habitA);
    expect(data!.map((d) => d.id)).toEqual([c1.body.data.checkinId]);
  });

  it("partner's check-in -> 403 not_your_habit", async () => {
    const { a, b, habitA } = await makeActivePact();
    const c = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    const r = await callApi(b.client, 'undoCheckIn', { checkinId: c.body.data.checkinId }, { now: THU });
    expect([r.status, r.body.code]).toEqual([403, 'not_your_habit']);
  });

  it('after finalize_at -> 409 week_finalized and the check-in stays', async () => {
    const { a, habitA, pactId } = await makeActivePact();
    const c = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    const { data } = await admin.from('pacts').select('finalize_at').eq('id', pactId).single();
    const r = await callApi(a.client, 'undoCheckIn', { checkinId: c.body.data.checkinId }, { now: new Date(data!.finalize_at) });
    expect([r.status, r.body.code]).toEqual([409, 'week_finalized']);
    const { count } = await admin.from('checkins').select('id', { count: 'exact', head: true }).eq('habit_id', habitA);
    expect(count).toBe(1);
  });

  it('unknown id -> 404', async () => {
    const { a } = await makeActivePact();
    const r = await callApi(a.client, 'undoCheckIn', { checkinId: crypto.randomUUID() }, { now: THU });
    expect([r.status, r.body.code]).toEqual([404, 'not_found']);
  });

  it('deletes the stored photo', async () => {
    const { a, coupleId, habitA } = await makeActivePact();
    const path = `${coupleId}/${a.id}/${crypto.randomUUID()}.jpg`;
    const up = await admin.storage.from('proofs').upload(path, new Blob(['x'], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
    expect(up.error).toBeNull();
    const c = await callApi(a.client, 'checkIn', { habitId: habitA, photoPath: path }, { now: THU });
    expect((await callApi(a.client, 'undoCheckIn', { checkinId: c.body.data.checkinId }, { now: THU })).status).toBe(200);
    const dl = await admin.storage.from('proofs').download(path);
    expect(dl.error).not.toBeNull();
  });
});

describe('react', () => {
  it('partner reacts; a second reaction replaces the emoji; own reaction is 403', async () => {
    const { a, b, habitA } = await makeActivePact();
    const c = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    const checkinId = c.body.data.checkinId as string;
    const r1 = await callApi(b.client, 'react', { checkinId, emoji: '🔥' }, { now: FRI });
    expect(r1.body).toEqual({ ok: true, data: {} });
    expect((await callApi(b.client, 'react', { checkinId, emoji: '💪' }, { now: FRI })).status).toBe(200);
    const { data } = await admin.from('reactions').select('emoji, user_id').eq('checkin_id', checkinId);
    expect(data).toEqual([{ emoji: '💪', user_id: b.id }]);
    const own = await callApi(a.client, 'react', { checkinId, emoji: '🔥' }, { now: FRI });
    expect([own.status, own.body.code]).toEqual([403, 'not_your_habit']);
  });

  it('emoji outside the set -> 400 invalid_input', async () => {
    const { a, b, habitA } = await makeActivePact();
    const c = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    const r = await callApi(b.client, 'react', { checkinId: c.body.data.checkinId, emoji: '💩' }, { now: FRI });
    expect([r.status, r.body.code]).toEqual([400, 'invalid_input']);
  });

  it("another couple's check-in -> 404", async () => {
    const { a, habitA } = await makeActivePact();
    const other = await makeActivePact();
    const c = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    const r = await callApi(other.b.client, 'react', { checkinId: c.body.data.checkinId, emoji: '🔥' }, { now: FRI });
    expect([r.status, r.body.code]).toEqual([404, 'not_found']);
  });
});

describe('locked check-in writes (R16a)', () => {
  async function settle(pactId: string) {
    const { error } = await admin.from('pacts').update({ status: 'settled', stamp: false }).eq('id', pactId);
    expect(error).toBeNull();
  }

  it('check-in on a settled pact -> 409 week_finalized', async () => {
    const { a, habitA, pactId } = await makeActivePact();
    await settle(pactId);
    const r = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    expect([r.status, r.body.code]).toEqual([409, 'week_finalized']);
  });

  it('undo on a settled pact -> 409 week_finalized', async () => {
    const { a, habitA, pactId } = await makeActivePact();
    const ci = await callApi(a.client, 'checkIn', { habitId: habitA }, { now: THU });
    await settle(pactId);
    const r = await callApi(a.client, 'undoCheckIn', { checkinId: ci.body.data.checkinId }, { now: THU });
    expect([r.status, r.body.code]).toEqual([409, 'week_finalized']);
  });

  it('the SQL write functions refuse a settled pact and write nothing', async () => {
    const { a, habitA, pactId } = await makeActivePact();
    const ok = await admin.rpc('check_in', { p_habit: habitA, p_user: a.id, p_date: '2027-01-07', p_photo: null });
    expect(ok.error).toBeNull();
    expect(ok.data).toHaveLength(1);
    await settle(pactId);
    const ci = await admin.rpc('check_in', { p_habit: habitA, p_user: a.id, p_date: '2027-01-06', p_photo: null });
    expect(ci.error).toBeNull();
    expect(ci.data).toEqual([]);
    const un = await admin.rpc('undo_check_in', { p_checkin: ok.data[0].checkin_id });
    expect(un.error).toBeNull();
    expect(un.data).toEqual([]);
    const { count } = await admin.from('checkins').select('id', { count: 'exact', head: true }).eq('habit_id', habitA);
    expect(count).toBe(1);
  });
});
