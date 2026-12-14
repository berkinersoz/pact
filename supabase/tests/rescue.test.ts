import { describe, expect, it } from 'vitest';
import { admin, callApi, makeActivePact, makeCouple } from './helpers';

const THU = new Date('2027-01-07T12:00:00Z');
const AFTER = new Date('2027-01-11T12:00:00Z'); // past finalize_at

describe('rescue', () => {
  it('partner behind can be rescued', async () => {
    const { a, b, pactId } = await makeActivePact();
    const r = await callApi(a.client, 'rescue', { pactId, act: '  Made you dinner  ' }, { now: THU });
    expect(r.status).toBe(200);
    const { data } = await admin.from('rescues').select('*').eq('id', r.body.data.rescueId).single();
    expect(data).toMatchObject({ pact_id: pactId, rescuer_id: a.id, rescued_id: b.id, act: 'Made you dinner', outcome: null });
  });

  it('second rescue same week -> 409 rescue_not_allowed (also when racing)', async () => {
    const { a, pactId } = await makeActivePact();
    const r1 = await callApi(a.client, 'rescue', { pactId, act: 'one' }, { now: THU });
    const r2 = await callApi(a.client, 'rescue', { pactId, act: 'two' }, { now: THU });
    expect(r1.status).toBe(200);
    expect([r2.status, r2.body.code]).toEqual([409, 'rescue_not_allowed']);
    const m = await makeActivePact();
    const rs = await Promise.all([1, 2, 3].map((i) => callApi(m.a.client, 'rescue', { pactId: m.pactId, act: `x${i}` }, { now: THU })));
    expect(rs.map((r) => r.status).sort()).toEqual([200, 409, 409]);
    expect(rs.filter((r) => r.status === 409).every((r) => r.body.code === 'rescue_not_allowed')).toBe(true);
  });

  it('partner already on target -> 409 rescue_not_allowed', async () => {
    const { a, b, pactId, habitB } = await makeActivePact({ targetB: 1 });
    await callApi(b.client, 'checkIn', { habitId: habitB }, { now: THU });
    const r = await callApi(a.client, 'rescue', { pactId, act: 'x' }, { now: THU });
    expect([r.status, r.body.code]).toEqual([409, 'rescue_not_allowed']);
  });

  it('rescue_insert refuses a pact that is no longer active, and is service-role only', async () => {
    const { a, b, pactId } = await makeActivePact();
    const args = { p_pact: pactId, p_rescuer: a.id, p_rescued: b.id, p_act: 'x', p_photo: null };
    await admin.from('pacts').update({ status: 'settled' }).eq('id', pactId);
    const r = await admin.rpc('rescue_insert', args);
    expect(r.data).toEqual([{ status: 'not_active', rescue_id: null }]);
    const { count } = await admin.from('rescues').select('id', { count: 'exact', head: true }).eq('pact_id', pactId);
    expect(count).toBe(0);
    const denied = await a.client.rpc('rescue_insert', args);
    expect(denied.error).not.toBeNull();
  });

  it('active_forfeits is read-only for signed-in users', async () => {
    const { a, coupleId } = await makeActivePact();
    const ins = await a.client.from('active_forfeits').insert({ couple_id: coupleId, title: 'x' });
    expect(ins.error).not.toBeNull();
    const sel = await a.client.from('active_forfeits').select('id').limit(1);
    expect(sel.error).toBeNull();
  });

  it('draft pact -> 409 pact_locked', async () => {
    const { a, pactId } = await makeActivePact();
    await admin.from('pacts').update({ status: 'draft' }).eq('id', pactId);
    const r = await callApi(a.client, 'rescue', { pactId: pactId, act: 'x' }, { now: THU });
    expect([r.status, r.body.code]).toEqual([409, 'pact_locked']);
  });

  it('after finalize_at -> 409 week_finalized', async () => {
    const { a, pactId } = await makeActivePact();
    const r = await callApi(a.client, 'rescue', { pactId, act: 'x' }, { now: AFTER });
    expect([r.status, r.body.code]).toEqual([409, 'week_finalized']);
  });

  it('other couple pact -> 404; bad act -> 400; foreign photo -> 400', async () => {
    const m = await makeActivePact();
    const other = await makeCouple();
    const r1 = await callApi(other.a.client, 'rescue', { pactId: m.pactId, act: 'x' }, { now: THU });
    expect([r1.status, r1.body.code]).toEqual([404, 'not_found']);
    for (const act of ['', '   ', 'y'.repeat(141)]) {
      const r = await callApi(m.a.client, 'rescue', { pactId: m.pactId, act }, { now: THU });
      expect([r.status, r.body.code]).toEqual([400, 'invalid_input']);
    }
    const r2 = await callApi(m.a.client, 'rescue', { pactId: m.pactId, act: 'x', photoPath: `${m.coupleId}/${m.b.id}/p.jpg` }, { now: THU });
    expect([r2.status, r2.body.code]).toEqual([400, 'invalid_input']);
    const ok = await callApi(m.a.client, 'rescue', { pactId: m.pactId, act: 'x', photoPath: `${m.coupleId}/${m.a.id}/p.jpg` }, { now: THU });
    expect(ok.status).toBe(200);
  });
});
