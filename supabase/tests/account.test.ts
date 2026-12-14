import { describe, expect, it } from 'vitest';
import { addPact, admin, callApi, makeActivePact, makeCouple, makeUser } from './helpers';

const THU = new Date('2027-01-07T12:00:00Z');

async function upload(path: string) {
  const { error } = await admin.storage.from('proofs').upload(path, new Blob(['x']), { contentType: 'image/jpeg', upsert: true });
  if (error) throw error;
}
async function listFolder(path: string) {
  const { data, error } = await admin.storage.from('proofs').list(path);
  if (error) throw error;
  return data.filter((o) => o.id);
}
async function exists(path: string) {
  const { data, error } = await admin.storage.from('proofs').download(path);
  return !error && !!data;
}

describe('deleteAccount', () => {
  it('deleting A leaves B alone with no active pact and able to createInvite', async () => {
    const m = await makeActivePact();
    await callApi(m.a.client, 'checkIn', { habitId: m.habitA }, { now: THU });
    const r = await callApi(m.a.client, 'rescue', { pactId: m.pactId, act: 'coffee' }, { now: THU });
    expect(r.status).toBe(200);
    // B approves-by-array and an invite exists
    await admin.from('rescue_debts').insert({ owed_by: m.b.id, owed_to: m.a.id, rescue_id: r.body.data.rescueId ?? (await admin.from('rescues').select('id').eq('pact_id', m.pactId).single()).data!.id });
    await admin.from('invites').insert({ code: 'ABCDEFGH', couple_id: m.coupleId, created_by: m.b.id, expires_at: new Date(Date.now() + 1e9).toISOString() });

    const del = await callApi(m.a.client, 'deleteAccount');
    expect([del.status, del.body.ok]).toEqual([200, true]);

    expect((await admin.auth.admin.getUserById(m.a.id)).data.user).toBeNull();
    const { data: members } = await admin.from('members').select('user_id').eq('couple_id', m.coupleId);
    expect(members!.map((x) => x.user_id)).toEqual([m.b.id]);
    for (const t of ['pacts', 'seasons', 'invites', 'rescue_debts'] as const) {
      const q = t === 'rescue_debts' ? admin.from(t).select('id').or(`owed_by.eq.${m.b.id},owed_to.eq.${m.b.id}`) : admin.from(t).select('*').eq('couple_id', m.coupleId);
      expect((await q).data).toEqual([]);
    }
    const { data: fi } = await admin.from('forfeit_items').select('approved_by, created_by, vetoed_by').eq('couple_id', m.coupleId);
    expect(fi!.some((x) => x.approved_by.includes(m.a.id))).toBe(false);
    const inv = await callApi(m.b.client, 'createInvite');
    expect([inv.status, typeof inv.body.data?.code]).toEqual([200, 'string']);
  });

  it('keeps settled pacts but drops owed forfeits', async () => {
    const m = await makeActivePact();
    await admin.from('pacts').update({ status: 'settled', stamp: false }).eq('id', m.pactId);
    await admin.from('week_results').insert([
      { pact_id: m.pactId, user_id: m.b.id, outcome: 'owes', forfeit_status: 'owed', forfeit_item_id: m.forfeitId },
    ]);
    const del = await callApi(m.a.client, 'deleteAccount');
    expect(del.status).toBe(200);
    const { data: p } = await admin.from('pacts').select('id').eq('couple_id', m.coupleId);
    expect(p!.map((x) => x.id)).toEqual([m.pactId]);
    const { data: wr } = await admin.from('week_results').select('*').eq('pact_id', m.pactId).eq('forfeit_status', 'owed');
    expect(wr).toEqual([]);
    const { data: s } = await admin.from('seasons').select('status').eq('id', m.seasonId).single();
    expect(s!.status).not.toBe('active');
  });

  it('deleting the last member removes the couple', async () => {
    const m = await makeActivePact();
    expect((await callApi(m.a.client, 'deleteAccount')).status).toBe(200);
    expect((await callApi(m.b.client, 'deleteAccount')).status).toBe(200);
    const { data } = await admin.from('couples').select('id').eq('id', m.coupleId);
    expect(data).toEqual([]);
    expect((await admin.auth.admin.getUserById(m.b.id)).data.user).toBeNull();
  });

  it("A's photos are gone from storage, B's remain", async () => {
    const m = await makeCouple();
    for (let i = 0; i < 3; i++) await upload(`${m.coupleId}/${m.a.id}/p${i}.jpg`);
    await upload(`${m.coupleId}/${m.b.id}/keep.jpg`);
    expect((await callApi(m.a.client, 'deleteAccount')).status).toBe(200);
    expect(await listFolder(`${m.coupleId}/${m.a.id}`)).toEqual([]);
    expect(await listFolder(`${m.coupleId}/${m.b.id}`)).toHaveLength(1);
  });

  it('removes nested objects under the deleted user prefix too', async () => {
    const m = await makeCouple();
    const nested = `${m.coupleId}/${m.a.id}/pact1/sub/n.jpg`;
    const top = `${m.coupleId}/${m.a.id}/t.jpg`;
    const keep = `${m.coupleId}/${m.b.id}/pact1/keep.jpg`;
    for (const p of [nested, top, keep]) await upload(p);
    expect((await callApi(m.a.client, 'deleteAccount')).status).toBe(200);
    expect(await exists(nested)).toBe(false);
    expect(await exists(top)).toBe(false);
    expect(await exists(keep)).toBe(true);
  });

  it("removes the partner's photos on the draft/active pacts that deletion removes, keeps others", async () => {
    const m = await makeActivePact();
    const ci = `${m.coupleId}/${m.b.id}/${m.pactId}/ci.jpg`;
    const rs = `${m.coupleId}/${m.b.id}/rescue.jpg`;
    const other = `${m.coupleId}/${m.b.id}/unrelated.jpg`;
    for (const p of [ci, rs, other]) await upload(p);
    await admin.from('checkins').insert({ habit_id: m.habitB, user_id: m.b.id, local_date: '2027-01-05', photo_path: ci });
    await admin.from('rescues').insert({ pact_id: m.pactId, rescuer_id: m.b.id, rescued_id: m.a.id, act: 'coffee', photo_path: rs });
    expect((await callApi(m.a.client, 'deleteAccount')).status).toBe(200);
    expect(await exists(ci)).toBe(false);
    expect(await exists(rs)).toBe(false);
    expect(await exists(other)).toBe(true);
  });

  it('a user with no couple just has their auth user deleted', async () => {
    const u = await makeUser();
    expect((await callApi(u.client, 'deleteAccount')).status).toBe(200);
    expect((await admin.auth.admin.getUserById(u.id)).data.user).toBeNull();
  });

  it('retry after the DB part succeeded still works (idempotent)', async () => {
    const m = await makeCouple();
    // simulate a crash after the DB step: run the DB function directly
    const { error } = await admin.rpc('delete_account_data', { p_user: m.a.id });
    expect(error).toBeNull();
    const again = await admin.rpc('delete_account_data', { p_user: m.a.id });
    expect(again.error).toBeNull();
    expect((await callApi(m.a.client, 'deleteAccount')).status).toBe(200);
    expect((await admin.auth.admin.getUserById(m.a.id)).data.user).toBeNull();
  });

  it('the data function is not callable by users', async () => {
    const m = await makeCouple();
    const { error } = await m.a.client.rpc('delete_account_data', { p_user: m.b.id });
    expect(error).not.toBeNull();
  });
});
