import { describe, expect, it } from 'vitest';
import { admin, callApi, dreamRow, makeCouple, makeDream, makeSolo, MON, ok, plantSteps, refused, rows } from './helpers';

const WED = '2027-01-06T12:00:00Z';
const card = (postcard = 'lisbon') => ({ kind: 'postcard', postcard });
const version = (over: object = {}) => ({ name: 'Lisbon', steps: 8, picture: card(), ...over });

/** A's Dream, sent to B and waiting. */
async function waiting() {
  const m = await makeCouple();
  const { dreamId } = await ok(m.a.client, 'saveDream', { name: 'Lisbon' }, MON);
  const { offerId } = await ok(m.a.client, 'sendDreamOffer', { dreamId, seenOfferId: null, ...version() }, MON);
  return { ...m, dreamId: dreamId as string, offerId: offerId as string };
}

describe('saving', () => {
  it('8 steps by default, 4 to 12 allowed', async () => {
    const { a } = await makeCouple();
    const { dreamId } = await ok(a.client, 'saveDream', { name: '  Lisbon  ' }, MON);
    expect(await dreamRow(dreamId)).toMatchObject({ name: 'Lisbon', steps: 8, status: 'saved', picture_kind: 'postcard', started_on: null, created_by: a.id });
    for (const bad of [{ name: 'x', steps: 3 }, { name: 'x', steps: 13 }, { name: 'x', steps: 5.5 }, { name: ' ' }, { name: 'x'.repeat(61) }, { steps: 5 }]) {
      expect(await refused(a.client, 'saveDream', bad, MON), JSON.stringify(bad)).toEqual([400, 'invalid_input']);
    }
    await ok(a.client, 'saveDream', { dreamId, steps: 12, picture: card('two-mugs') }, MON);
    expect(await dreamRow(dreamId)).toMatchObject({ name: 'Lisbon', steps: 12, postcard: 'two-mugs' });
  });

  it('on your own a Dream can be saved, not sent', async () => {
    const { a } = await makeSolo();
    const { dreamId } = await ok(a.client, 'saveDream', { name: 'Lisbon' }, MON);
    expect(await refused(a.client, 'sendDreamOffer', { dreamId, seenOfferId: null, ...version() }, MON)).toEqual([409, 'partner_missing']);
    expect((await dreamRow(dreamId)).status).toBe('saved');
  });

  it("another couple's Dream -> 404", async () => {
    const m = await waiting();
    const { a: x } = await makeCouple();
    expect(await refused(x.client, 'saveDream', { dreamId: m.dreamId, name: 'Mine' }, MON)).toEqual([404, 'not_found']);
    expect(await refused(x.client, 'sendDreamOffer', { dreamId: m.dreamId, seenOfferId: m.offerId, ...version() }, MON)).toEqual([404, 'not_found']);
    expect(await refused(x.client, 'agreeDream', { dreamId: m.dreamId, offerId: m.offerId }, MON)).toEqual([404, 'not_found']);
    expect(await refused(x.client, 'discardDream', { dreamId: m.dreamId }, MON)).toEqual([404, 'not_found']);
  });

  it('discard: a saved Dream, or your own waiting one; never a running one', async () => {
    const m = await waiting();
    expect(await refused(m.b.client, 'discardDream', { dreamId: m.dreamId }, MON)).toEqual([403, 'not_your_habit']);
    await ok(m.a.client, 'discardDream', { dreamId: m.dreamId }, MON);
    expect(await dreamRow(m.dreamId)).toBeUndefined();
    const running = await makeDream(m.a, m.b);
    expect(await refused(m.a.client, 'discardDream', { dreamId: running }, MON)).toEqual([404, 'not_found']);
  });
});

describe('agreeing', () => {
  it('the partner says yes: it starts that day', async () => {
    const m = await waiting();
    expect((await dreamRow(m.dreamId)).status).toBe('waiting');
    expect(await ok(m.b.client, 'agreeDream', { dreamId: m.dreamId, offerId: m.offerId }, WED)).toEqual({ status: 'active' });
    expect(await dreamRow(m.dreamId)).toMatchObject({ status: 'active', started_on: '2027-01-06', steps: 8 });
  });

  it('a suggestion sent back unchanged is agreed; a mix goes back to the partner', async () => {
    const m = await waiting();
    const s = await ok(m.b.client, 'sendDreamOffer', { dreamId: m.dreamId, seenOfferId: m.offerId, ...version({ steps: 6, name: 'Porto' }), note: 'Closer?' }, MON);
    expect(s.status).toBe('sent');
    const mix = await ok(m.a.client, 'sendDreamOffer', { dreamId: m.dreamId, seenOfferId: s.offerId, ...version({ steps: 6 }) }, MON);
    expect(mix.status).toBe('sent');
    expect((await dreamRow(m.dreamId)).status).toBe('waiting');
    expect(await ok(m.b.client, 'sendDreamOffer', { dreamId: m.dreamId, seenOfferId: mix.offerId, ...version({ steps: 6 }) }, MON))
      .toEqual({ status: 'agreed', offerId: mix.offerId });
    expect(await dreamRow(m.dreamId)).toMatchObject({ status: 'active', name: 'Lisbon', steps: 6 });
  });

  it('only the open version, and never your own', async () => {
    const m = await waiting();
    const s = await ok(m.b.client, 'sendDreamOffer', { dreamId: m.dreamId, seenOfferId: m.offerId, ...version({ steps: 6 }) }, MON);
    expect(await refused(m.b.client, 'agreeDream', { dreamId: m.dreamId, offerId: m.offerId }, MON)).toEqual([409, 'changed']);
    expect(await refused(m.b.client, 'agreeDream', { dreamId: m.dreamId, offerId: s.offerId }, MON)).toEqual([403, 'not_your_habit']);
    expect(await refused(m.a.client, 'sendDreamOffer', { dreamId: m.dreamId, seenOfferId: m.offerId, ...version() }, MON)).toEqual([409, 'changed']);
    expect(await refused(m.a.client, 'saveDream', { dreamId: m.dreamId, name: 'Rome' }, MON)).toEqual([400, 'invalid_input']);
  });

  it('waits without a time limit, and either partner can send a new version', async () => {
    const m = await waiting();
    const later = '2027-03-05T09:00:00Z';
    await ok(m.a.client, 'sync', {}, later);
    expect((await dreamRow(m.dreamId)).status).toBe('waiting');
    const again = await ok(m.a.client, 'sendDreamOffer', { dreamId: m.dreamId, seenOfferId: m.offerId, ...version({ steps: 5 }) }, later);
    await ok(m.b.client, 'agreeDream', { dreamId: m.dreamId, offerId: again.offerId }, later);
    expect(await dreamRow(m.dreamId)).toMatchObject({ status: 'active', steps: 5 });
  });

  it('agreeing twice at once starts it once', async () => {
    const m = await waiting();
    const both = await Promise.all([1, 2].map(() => callApi(m.b.client, 'agreeDream', { dreamId: m.dreamId, offerId: m.offerId }, { now: MON })));
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it('one Dream at a time: the next can be saved, not sent', async () => {
    const m = await makeCouple();
    await makeDream(m.a, m.b);
    const { dreamId } = await ok(m.b.client, 'saveDream', { name: 'Rome' }, MON);
    expect(await refused(m.b.client, 'sendDreamOffer', { dreamId, seenOfferId: null, ...version({ name: 'Rome' }) }, MON)).toEqual([409, 'dream_exists']);
  });
});

describe('a running Dream', () => {
  it('name and picture change at once, the steps do not', async () => {
    const m = await makeCouple();
    const dreamId = await makeDream(m.a, m.b);
    await ok(m.b.client, 'saveDream', { dreamId, name: 'Porto', picture: card('two-mugs') }, WED);
    expect(await dreamRow(dreamId)).toMatchObject({ name: 'Porto', postcard: 'two-mugs', status: 'active' });
    expect(await rows(admin.from('dream_offers').select('id').eq('dream_id', dreamId).eq('status', 'open'))).toEqual([]);
    expect(await refused(m.b.client, 'saveDream', { dreamId, steps: 6 }, WED)).toEqual([400, 'invalid_input']);
  });

  it('a new number of steps needs both, and stays above the steps taken', async () => {
    const m = await makeCouple();
    const dreamId = await makeDream(m.a, m.b);
    await plantSteps(m.coupleId, dreamId, 5);
    const send = { dreamId, seenOfferId: null, ...version() };
    expect(await refused(m.a.client, 'sendDreamOffer', { ...send, steps: 5 }, WED)).toEqual([400, 'invalid_input']);
    const s = await ok(m.a.client, 'sendDreamOffer', { ...send, steps: 6, name: 'Ignored' }, WED);
    expect(s.status).toBe('sent');
    expect((await dreamRow(dreamId)).steps).toBe(8);
    await ok(m.b.client, 'agreeDream', { dreamId, offerId: s.offerId }, WED);
    expect(await dreamRow(dreamId)).toMatchObject({ steps: 6, name: 'Lisbon', started_on: '2027-01-04' });
  });

  it('a step taken in the meantime is checked again when the partner agrees', async () => {
    const m = await makeCouple();
    const dreamId = await makeDream(m.a, m.b);
    const s = await ok(m.a.client, 'sendDreamOffer', { dreamId, seenOfferId: null, ...version({ steps: 6 }) }, WED);
    await plantSteps(m.coupleId, dreamId, 6);
    expect(await refused(m.b.client, 'agreeDream', { dreamId, offerId: s.offerId }, WED)).toEqual([400, 'invalid_input']);
    expect((await dreamRow(dreamId)).steps).toBe(8);
  });
});

describe('the picture', () => {
  it('a new photo comes from your own folder; the one already chosen can be sent back', async () => {
    const m = await makeCouple();
    const photo = (user: string, over: object = {}) => ({ kind: 'photo', path: `${m.coupleId}/${user}/view.jpg`, x: 0.4, y: 0.6, zoom: 1.7, ...over });
    expect(await refused(m.a.client, 'saveDream', { name: 'Lisbon', picture: photo(m.b.id) }, MON)).toEqual([400, 'invalid_input']);
    for (const bad of [{ x: 1.1 }, { y: -0.1 }, { zoom: 0.9 }, { zoom: 4.1 }]) {
      expect(await refused(m.a.client, 'saveDream', { name: 'Lisbon', picture: photo(m.a.id, bad) }, MON)).toEqual([400, 'invalid_input']);
    }
    expect(await refused(m.a.client, 'saveDream', { name: 'Lisbon', picture: card('No Such/Card') }, MON)).toEqual([400, 'invalid_input']);

    const { dreamId } = await ok(m.a.client, 'saveDream', { name: 'Lisbon', picture: photo(m.a.id) }, MON);
    expect(await dreamRow(dreamId)).toMatchObject({ picture_kind: 'photo', postcard: null, photo_x: 0.4, photo_y: 0.6, photo_zoom: 1.7 });
    const s = await ok(m.a.client, 'sendDreamOffer', { dreamId, seenOfferId: null, ...version({ picture: photo(m.a.id) }) }, MON);
    // B answers with A's photo, framed differently, then A sends that back unchanged.
    const t = await ok(m.b.client, 'sendDreamOffer', { dreamId, seenOfferId: s.offerId, ...version({ picture: photo(m.a.id, { zoom: 2 }) }) }, MON);
    expect(t.status).toBe('sent');
    const r = await ok(m.a.client, 'sendDreamOffer', { dreamId, seenOfferId: t.offerId, ...version({ picture: photo(m.a.id, { zoom: 2 }) }) }, MON);
    expect(r.status).toBe('agreed');
    expect(await dreamRow(dreamId)).toMatchObject({ status: 'active', photo_zoom: 2 });
  });
});
