import { describe, expect, it } from 'vitest';
import {
  admin, callApi, callService, habitRow, makeCouple, makeHabit, makeSealedHabit, makeSolo, MON, ok, rows, weeksOf,
} from './helpers';

// Touches every couple in the database: run this file on its own.
const AT = '2027-01-11T12:00:00Z';
const sweep = async (now: string) => {
  const r = await callService('finalizeDue', {}, { now });
  expect(r.status).toBe(200);
  return r.body.data as { checked: number; failed: number };
};

describe('finalizeDue', () => {
  it('settles, opens and rests for everyone; a second run changes nothing; one couple in trouble stops nobody', async () => {
    const m = await makeCouple();
    await makeSealedHabit(m.a, m.b);
    const solo = await makeSolo();
    await makeHabit(solo.a);
    const quiet = await makeCouple();
    const waiting = await makeHabit(quiet.a, { favour: { title: 'Tea in bed' } });
    const broken = await makeSolo();
    await makeHabit(broken.a);
    await rows(admin.from('couples').update({ timezone: 'No/Such_Zone' }).eq('id', broken.coupleId).select('id'));

    try {
      // At the settle time only the person on their own is settled.
      await sweep('2027-01-10T18:00:00Z');
      expect((await weeksOf(solo.coupleId))[0]!.status).toBe('final');
      expect((await weeksOf(m.coupleId))[0]!.status).toBe('open');

      const first = await sweep(AT);
      expect(first.checked).toBeGreaterThanOrEqual(4);
      expect(first.failed).toBeGreaterThanOrEqual(1);
      const seen = async () => [await weeksOf(m.coupleId), await weeksOf(solo.coupleId),
        await rows(admin.from('jar_entries').select('*').eq('couple_id', m.coupleId))];
      const after = await seen();
      expect((after[0] as { status: string }[]).map((w) => w.status)).toEqual(['final', 'open']);
      expect((after[1] as { status: string }[]).map((w) => w.status)).toEqual(['final', 'open']);
      expect(after[2]).toHaveLength(1);
      expect((await habitRow(waiting.habitId)).status).toBe('resting');

      const due = async () => (await rows(admin.rpc('due_couples', { p_now: AT }))).map((c) => c.couple_id);
      expect(await due()).not.toContain(m.coupleId);
      expect(await due()).not.toContain(solo.coupleId);
      expect(await due()).not.toContain(quiet.coupleId);
      const second = await sweep(AT);
      // Only couples with something to do are looked at: the one in trouble still is.
      expect(second.checked).toBeLessThan(first.checked);
      expect(second.failed).toBeGreaterThanOrEqual(1);
      expect(await seen()).toEqual(after);
    } finally {
      await admin.from('couples').update({ timezone: 'Europe/London' }).eq('id', broken.coupleId);
    }
  }, 60_000);

  it('only the service key may call it', async () => {
    const { a } = await makeSolo();
    const r = await callApi(a.client, 'finalizeDue', {}, { now: MON });
    expect([r.status, r.body.code]).toEqual([403, 'unauthenticated']);
  });
});
