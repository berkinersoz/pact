import { describe, expect, it } from 'vitest';
import {
  admin, callApi, canSee, dreamRow, habitRow, joinPartner, makeCouple, makeDream, makeHabit, makeSealedHabit, makeSolo, makeUser, MON, ok,
  refused, rows, snapshots, upload, weeksOf,
} from './helpers';
import type { TestUser } from './helpers';

const WED = '2027-01-06T12:00:00Z';
const THU = '2027-01-07T12:00:00Z';
const TEA = { title: 'Tea in bed' };

const habitsOf = (u: TestUser, coupleId: string) =>
  rows(admin.from('habits').select('*').eq('user_id', u.id).eq('couple_id', coupleId).order('created_at'));
const coupleOf = async (u: TestUser): Promise<string | undefined> =>
  (await rows(admin.from('members').select('couple_id').eq('user_id', u.id)))[0]?.couple_id;
const coupleRow = async (id: string) => (await rows(admin.from('couples').select('*').eq('id', id)))[0];
const checkinsOf = async (u: TestUser) => (await rows(admin.from('checkins').select('id').eq('user_id', u.id))).length;

/** A couple with a habit and check-ins each, a running Dream, one final week and a favour done. */
async function together() {
  const m = await makeCouple();
  const aHabit = await makeSealedHabit(m.a, m.b, { what: 'run' });
  const bHabit = await makeSealedHabit(m.b, m.a, { what: 'read' });
  const dreamId = await makeDream(m.a, m.b);
  const photo = `${m.coupleId}/${m.a.id}/run.jpg`;
  await upload(photo);
  await ok(m.a.client, 'checkIn', { habitId: aHabit, photoPath: photo }, WED);
  await ok(m.b.client, 'checkIn', { habitId: bHabit }, WED);
  await ok(m.a.client, 'sync', {}, '2027-01-11T12:00:00Z');
  const entry = (await rows(admin.from('jar_entries').select('id').eq('couple_id', m.coupleId).eq('owed_by', m.a.id)))[0]!.id as string;
  await ok(m.b.client, 'markFavourDone', { entryId: entry, memory: 'So good' }, '2027-01-12T09:00:00Z');
  return { ...m, aHabit, bHabit, dreamId, photo, entry };
}
const TUE2 = '2027-01-12T10:00:00Z';

describe('leaveCouple', () => {
  it('the running week ends without favours or a step, and the Dream stops', async () => {
    const m = await makeCouple();
    await makeSealedHabit(m.a, m.b, { target: 1 });
    await makeSealedHabit(m.b, m.a);
    const waiting = await makeHabit(m.b, { favour: TEA });
    const dreamId = await makeDream(m.a, m.b);
    await ok(m.a.client, 'leaveCouple', {}, THU);
    expect((await weeksOf(m.coupleId))[0]).toMatchObject({ status: 'final', good: false, step_number: null });
    expect(await rows(admin.from('jar_entries').select('id').eq('couple_id', m.coupleId))).toEqual([]);
    expect((await dreamRow(dreamId)).status).toBe('stopped');
    expect(await habitRow(waiting.habitId)).toBeUndefined();
    expect((await rows(admin.from('habits').select('status').eq('couple_id', m.coupleId))).map((h) => h.status)).toEqual(['ended', 'ended']);
    expect((await coupleRow(m.coupleId))!.ended_at).not.toBeNull();
  });

  it('a week that was already due is settled as usual first', async () => {
    const m = await makeCouple();
    await makeSealedHabit(m.a, m.b);
    await ok(m.a.client, 'leaveCouple', {}, '2027-01-11T12:00:00Z');
    expect(await rows(admin.from('jar_entries').select('owed_by').eq('couple_id', m.coupleId))).toEqual([{ owed_by: m.a.id }]);
  });

  it('both keep reading what they shared, and nobody can change it', async () => {
    const m = await together();
    await ok(m.a.client, 'leaveCouple', {}, TUE2);
    for (const u of [m.a, m.b]) {
      expect(await rows(u.client.from('weeks').select('id').eq('couple_id', m.coupleId))).toHaveLength(2);
      expect(await rows(u.client.from('habits').select('id').eq('couple_id', m.coupleId))).toHaveLength(2);
      expect(await rows(u.client.from('jar_entries').select('memory').eq('id', m.entry))).toEqual([{ memory: 'So good' }]);
      expect(await rows(u.client.from('past_members').select('user_id').eq('couple_id', m.coupleId))).toHaveLength(2);
      expect(await rows(u.client.from('dreams').select('id').eq('id', m.dreamId))).toHaveLength(1);
      expect(await canSee(u.client, m.photo)).toBe(true);
      const own = u === m.a ? m.aHabit : m.bHabit;
      expect((await callApi(u.client, 'checkIn', { habitId: own }, { now: TUE2 })).status).toBe(u === m.a ? 403 : 404);
      const up = await u.client.storage.from('proofs').upload(`${m.coupleId}/${u.id}/late.jpg`, new Blob(['x'], { type: 'image/jpeg' }), { contentType: 'image/jpeg' });
      expect(up.error).not.toBeNull();
    }
    expect(await canSee((await makeCouple()).a.client, m.photo)).toBe(false);
  });

  it('the one who stays goes on alone with the same habits', async () => {
    const m = await together();
    await ok(m.a.client, 'setSettleSchedule', { weekday: 5, time: '20:30' }, TUE2);
    await ok(m.b.client, 'proposeFavour', { title: 'Evening walk' }, TUE2);
    await ok(m.a.client, 'leaveCouple', {}, TUE2);
    const next = (await coupleOf(m.b))!;
    expect(next).not.toBe(m.coupleId);
    expect(await coupleRow(next)).toMatchObject({ timezone: 'Europe/London', settle_weekday: 5, settle_time: '20:30:00', ended_at: null });
    const mine = await habitsOf(m.b, next);
    expect(mine).toMatchObject([{ what: 'read', status: 'active', sealed: false, favour_id: null, target: 3, active_from: '2027-01-12', counts_toward_dream: true }]);
    expect(await ok(m.b.client, 'checkIn', { habitId: mine[0]!.id }, TUE2)).toMatchObject({ count: 1 });
    // The menu comes along with only their own approvals.
    const menu = await rows(admin.from('favours').select('title, approved_by, created_by').eq('couple_id', next));
    expect(menu.length).toBeGreaterThanOrEqual(30);
    expect(menu.some((f) => f.approved_by.includes(m.a.id) || f.created_by === m.a.id)).toBe(false);
    expect(menu.find((f) => f.title === 'Evening walk')).toMatchObject({ approved_by: [m.b.id], created_by: m.b.id });
    // Favours the other person wrote stay in the archive: a later partner would read them.
    expect(menu.some((f) => f.title === 'Tea in bed')).toBe(false);
    // A new partner sees nothing of the earlier couple.
    const c = await joinPartner(m.b, TUE2);
    expect(await rows(c.client.from('weeks').select('id').eq('couple_id', m.coupleId))).toEqual([]);
    expect(await rows(c.client.from('habits').select('id').eq('couple_id', m.coupleId))).toEqual([]);
    expect(await rows(c.client.from('jar_entries').select('id'))).toEqual([]);
    expect(await canSee(c.client, m.photo)).toBe(false);
  });

  it('the one who leaves is in no couple and can start or join one', async () => {
    const m = await makeCouple();
    await ok(m.a.client, 'leaveCouple', {}, THU);
    expect(await coupleOf(m.a)).toBeUndefined();
    expect(await refused(m.a.client, 'createInvite', {}, THU)).toEqual([403, 'not_in_couple']);
    const { a: c } = await makeSolo();
    await joinPartner(c, THU, m.a);
    expect(await coupleOf(m.a)).toBe(await coupleOf(c));
  });

  it('on your own there is nobody to leave', async () => {
    const { a } = await makeSolo();
    expect(await refused(a.client, 'leaveCouple', {}, THU)).toEqual([409, 'partner_missing']);
  });

  it('both leave at the same moment: one archive', async () => {
    const m = await together();
    const both = await Promise.all([m.a, m.b].map((u) => callApi(u.client, 'leaveCouple', {}, { now: TUE2 })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(both.find((r) => r.status === 409)!.body.code).toBe('partner_missing');
    expect(await rows(admin.from('past_members').select('user_id').eq('couple_id', m.coupleId))).toHaveLength(2);
  });
});

describe('joining with habits', () => {
  it('both started alone: nobody loses a habit or a check-in', async () => {
    const a = await makeSolo();
    const b = await makeSolo();
    const { habitId: aHabit } = await makeHabit(a.a);
    const { habitId: bHabit } = await makeHabit(b.a, { what: 'read', countsTowardDream: true });
    const photo = `${b.coupleId}/${b.a.id}/read.jpg`;
    await upload(photo);
    await ok(b.a.client, 'checkIn', { habitId: bHabit, photoPath: photo }, MON);
    await ok(b.a.client, 'checkIn', { habitId: bHabit, localDate: '2027-01-05' }, WED);
    const { dreamId } = await ok(b.a.client, 'saveDream', { name: 'Rome' }, WED);
    await rows(admin.from('favours').insert({ couple_id: b.coupleId, title: 'Sing to me', created_by: b.a.id, approved_by: [b.a.id] }).select('id'));

    await joinPartner(a.a, WED, b.a);
    expect(await habitRow(aHabit)).toMatchObject({ status: 'active', couple_id: a.coupleId, sealed: false });
    expect(await habitRow(bHabit)).toMatchObject({ status: 'active', couple_id: a.coupleId, sealed: false, favour_id: null });
    expect(await snapshots(bHabit)).toMatchObject([{ week: '2027-01-04', first_day: '2027-01-04', target: 3, favour_id: null, counts_toward_dream: false }]);
    expect(await ok(b.a.client, 'checkIn', { habitId: bHabit }, WED)).toMatchObject({ count: 3, target: 3 });
    expect(await checkinsOf(b.a)).toBe(3);
    expect((await dreamRow(dreamId)).couple_id).toBe(a.coupleId);
    expect(await rows(admin.from('favours').select('approved_by').eq('couple_id', a.coupleId).eq('title', 'Sing to me'))).toEqual([{ approved_by: [b.a.id] }]);
    // No final weeks, so nothing to keep of the old couple. Its photos are still theirs to see.
    expect(await coupleRow(b.coupleId)).toBeUndefined();
    expect(await canSee(b.a.client, photo)).toBe(true);
    expect(await canSee(a.a.client, photo)).toBe(true);
  });

  it('weeks from before stay readable for the one who had them', async () => {
    const b = await makeSolo();
    const { habitId } = await makeHabit(b.a);
    const gone = await makeHabit(b.a, { what: 'swim' });
    await ok(b.a.client, 'checkIn', { habitId }, WED);
    await ok(b.a.client, 'checkIn', { habitId: gone.habitId }, WED);
    await ok(b.a.client, 'endHabit', { habitId: gone.habitId }, WED);
    const a = await makeSolo();
    await joinPartner(a.a, TUE2, b.a);
    expect((await coupleRow(b.coupleId))!.ended_at).not.toBeNull();
    expect((await weeksOf(b.coupleId)).map((w) => w.status)).toEqual(['final']);
    expect(await rows(b.a.client.from('weeks').select('id').eq('couple_id', b.coupleId))).toHaveLength(1);
    expect(await rows(a.a.client.from('weeks').select('id').eq('couple_id', b.coupleId))).toEqual([]);
    expect(await checkinsOf(b.a)).toBe(2);
    // The new couple starts with this week, not with the weeks before it.
    expect((await weeksOf(a.coupleId)).map((w) => [w.week_start, w.status])).toEqual([['2027-01-11', 'open']]);
    expect((await snapshots(habitId)).map((s) => s.week)).toEqual(['2027-01-04', '2027-01-11']);
  });

  it('the inviter is in another time zone and their week is over: the joiner keeps the week they had', async () => {
    const a = await makeSolo();
    await makeHabit(a.a);
    const b = await makeSolo({ timezone: 'America/New_York' });
    const { habitId } = await makeHabit(b.a, { target: 2 }, '2027-01-04T15:00:00Z');
    for (const localDate of ['2027-01-05', '2027-01-06']) await ok(b.a.client, 'checkIn', { habitId, localDate }, THU);
    await joinPartner(a.a, '2027-01-10T19:00:00Z', b.a);
    expect(await weeksOf(b.coupleId)).toMatchObject([{ week_start: '2027-01-04', status: 'final', good: false }]);
    expect(await snapshots(habitId)).toMatchObject([{ week: '2027-01-04', target: 2, count: 2, kept: true }]);
    expect(await rows(b.a.client.from('weeks').select('id').eq('couple_id', b.coupleId))).toHaveLength(1);
    await ok(a.a.client, 'sync', {}, '2027-01-11T09:00:00Z');
    expect((await snapshots(habitId)).map((x) => [x.week, x.target])).toEqual([['2027-01-04', 2], ['2027-01-11', 2]]);
  });

  it('another settle day: the running week is kept, and the new one starts on the day they join', async () => {
    const a = await makeSolo();
    await makeHabit(a.a);
    const b = await makeSolo();
    await ok(b.a.client, 'setSettleSchedule', { weekday: 3, time: '18:00' }, '2026-12-31T09:00:00Z');
    const { habitId } = await makeHabit(b.a, {}, '2026-12-31T09:00:00Z');
    for (const localDate of ['2026-12-31', '2027-01-01', '2027-01-02']) await ok(b.a.client, 'checkIn', { habitId, localDate }, '2027-01-03T09:00:00Z');
    await joinPartner(a.a, '2027-01-09T09:00:00Z', b.a); // their second week runs from the 7th to the 13th
    expect(await snapshots(habitId)).toMatchObject([
      { week: '2026-12-31', count: 3, kept: true },
      { week: '2027-01-04', first_day: '2027-01-09', target: 2, kept: null },
      { week: '2027-01-07', count: 0, kept: false },
    ]);
    expect(await checkinsOf(b.a)).toBe(3);
  });

  it('a habit ended before any week was final keeps its check-ins too', async () => {
    const b = await makeSolo();
    const { habitId } = await makeHabit(b.a);
    await ok(b.a.client, 'checkIn', { habitId }, MON);
    await ok(b.a.client, 'endHabit', { habitId }, MON);
    await joinPartner((await makeSolo()).a, WED, b.a);
    expect(await checkinsOf(b.a)).toBe(1);
  });

  it('when joining is not possible nothing moves and the invite stays', async () => {
    const m = await makeCouple();
    const b = await makeSolo();
    const { habitId } = await makeHabit(b.a);
    await ok(b.a.client, 'checkIn', { habitId }, MON);
    const code = 'WWWW2345';
    await admin.from('invites').delete().eq('code', code);
    await rows(admin.from('invites').insert({ code, couple_id: m.coupleId, created_by: m.a.id, expires_at: '2027-02-01T00:00:00Z' }).select('code'));
    expect(await refused(b.a.client, 'acceptInvite', { code, displayName: 'B' }, WED)).toEqual([409, 'couple_full']);
    expect(await coupleOf(b.a)).toBe(b.coupleId);
    expect(await habitRow(habitId)).toMatchObject({ couple_id: b.coupleId, status: 'active' });
    expect(await checkinsOf(b.a)).toBe(1);
    expect((await rows(admin.from('invites').select('used_at').eq('code', code)))[0]!.used_at).toBeNull();
    await admin.from('invites').delete().eq('code', code);
  });

  it('two people joining each other at the same moment end up in one couple', async () => {
    const a = await makeSolo();
    const b = await makeSolo();
    const codeA = (await ok(a.a.client, 'createInvite', {}, WED)).code;
    const codeB = (await ok(b.a.client, 'createInvite', {}, WED)).code;
    const both = await Promise.all([
      callApi(a.a.client, 'acceptInvite', { code: codeB, displayName: 'A' }, { now: WED }),
      callApi(b.a.client, 'acceptInvite', { code: codeA, displayName: 'B' }, { now: WED }),
    ]);
    expect(both.filter((r) => r.status === 200)).toHaveLength(1);
    expect(both.find((r) => r.status !== 200)!.status).toBeLessThan(500);
    expect(await coupleOf(a.a)).toBe(await coupleOf(b.a));
  });
});

describe('deleteAccount', () => {
  it('in a couple: the person is gone, their partner and what they shared stay', async () => {
    const m = await together();
    const nested = `${m.coupleId}/${m.a.id}/x/y.jpg`;
    const kept = `${m.coupleId}/${m.b.id}/mine.jpg`;
    await upload(nested);
    await upload(kept);
    await ok(m.a.client, 'answerWeek', { weekId: (await weeksOf(m.coupleId))[0]!.id, feeling: 'warm' }, TUE2);
    await ok(m.a.client, 'deleteAccount', {}, TUE2);

    expect((await admin.auth.admin.getUserById(m.a.id)).data.user).toBeNull();
    for (const t of ['habits', 'checkins', 'week_feelings', 'past_members', 'members']) {
      expect(await rows(admin.from(t).select('user_id').eq('user_id', m.a.id)), t).toEqual([]);
    }
    expect([await canSee(admin, m.photo), await canSee(admin, nested), await canSee(admin, kept)]).toEqual([false, false, true]);
    expect(await checkinsOf(m.b)).toBe(1);
    expect(await rows(m.b.client.from('jar_entries').select('status, owed_by, owed_to, memory').eq('id', m.entry)))
      .toEqual([{ status: 'done', owed_by: null, owed_to: m.b.id, memory: 'So good' }]);
    const next = (await coupleOf(m.b))!;
    expect(await habitsOf(m.b, next)).toHaveLength(1);
    await ok(m.b.client, 'createInvite', {}, TUE2);
  });

  it('a photo or memory they added to the partner’s history goes too', async () => {
    const m = await together();
    const pic = `${m.coupleId}/${m.a.id}/view.jpg`;
    await upload(pic);
    const picture = { kind: 'photo', path: pic, x: 0.5, y: 0.5, zoom: 1 };
    await ok(m.a.client, 'saveDream', { dreamId: m.dreamId, picture }, TUE2);
    const theirs = (await rows(admin.from('jar_entries').select('id').eq('couple_id', m.coupleId).eq('owed_to', m.a.id)))[0]!.id;
    await ok(m.a.client, 'markFavourDone', { entryId: theirs, memory: 'My words', photoPath: pic }, TUE2);
    await ok(m.a.client, 'deleteAccount', {}, TUE2);
    expect(await dreamRow(m.dreamId)).toMatchObject({ picture_kind: 'postcard', postcard: 'lisbon', photo_path: null });
    expect((await rows(admin.from('jar_entries').select('status, memory, photo_path').eq('id', theirs)))[0])
      .toEqual({ status: 'done', memory: null, photo_path: null });
  });

  it('the last person of a couple takes it with them', async () => {
    const m = await together();
    await ok(m.a.client, 'leaveCouple', {}, TUE2);
    await ok(m.a.client, 'deleteAccount', {}, TUE2);
    expect(await coupleRow(m.coupleId)).toBeDefined();
    const next = (await coupleOf(m.b))!;
    await ok(m.b.client, 'deleteAccount', {}, TUE2);
    expect(await coupleRow(m.coupleId)).toBeUndefined();
    expect(await coupleRow(next)).toBeUndefined();
  });

  it('someone without a couple, and a second try after it stopped halfway', async () => {
    const u = await makeUser();
    await ok(u.client, 'deleteAccount');
    expect((await admin.auth.admin.getUserById(u.id)).data.user).toBeNull();
    const m = await together();
    expect((await admin.rpc('forget_person', { p_user: m.a.id })).error).toBeNull();
    await ok(m.a.client, 'leaveCouple', {}, TUE2);
    await ok(m.a.client, 'deleteAccount', {}, TUE2);
    expect(await canSee(admin, m.photo)).toBe(false);
  });

  it('users cannot call the data functions themselves', async () => {
    const m = await makeCouple();
    expect((await m.a.client.rpc('forget_person', { p_user: m.b.id })).error).not.toBeNull();
    expect((await m.a.client.rpc('user_photo_names', { p_user: m.b.id })).error).not.toBeNull();
  });
});
