import AsyncStorage from '@react-native-async-storage/async-storage';
import { favourChoice, favourIdeas, firstEmpty, inSentence, isAgreed, readDraft, writeDraft, type Draft } from '../src/habitDraft';
import { favourRow, ME } from '../test-rows';

const full: Draft = { what: 'read 10 pages', cue: 'after dinner', identity: 'a reader', favour: 'a love note', target: 4, reminder: '20:30', counts: true };
beforeEach(() => AsyncStorage.clear());

test('the first blank that still needs you', () => {
  expect(firstEmpty(full, false)).toBeNull();
  expect(firstEmpty({ ...full, cue: '  ', favour: '' }, false)).toBe('cue');
  expect(firstEmpty({ ...full, favour: '' }, false)).toBe('favour');
  expect(firstEmpty({ ...full, favour: '' }, true)).toBeNull();
  expect(firstEmpty({ ...full, favour: 'pay you 5' }, false)).toBe('favour');
});
test('a favour on the menu goes by its id, in any case', () => {
  const menu = [favourRow({ id: 'gone', title: 'A love note', removed_by: ME }), favourRow({ id: 'note', title: 'A love note' })];
  expect(favourChoice(' a love note', menu)).toEqual({ id: 'note' });
  expect(favourChoice(' a walk ', menu)).toEqual({ title: 'a walk' });
  expect(isAgreed('a LOVE note', menu)).toBe(true);
  expect(isAgreed('a love note', [favourRow({ title: 'A love note', approved_by: [ME] })])).toBe(false);
});
test('ideas: what you both said yes to first, nothing one of you took off', () => {
  const ideas = favourIdeas([favourRow({ title: 'Foot rub' }), favourRow({ id: 'b', title: 'Cook dinner tonight', removed_by: ME }), favourRow({ id: 'c', title: 'Mine only', approved_by: [ME] })]);
  expect(ideas[0]).toBe('Foot rub');
  expect(ideas).not.toContain('Cook dinner tonight');
  expect(ideas).not.toContain('Mine only');
  expect(ideas).toHaveLength(8);
  expect(new Set(ideas).size).toBe(8);
});
test('an idea gets a small letter inside a sentence, your own words stay', () => {
  expect(inSentence('Breakfast in bed')).toBe('breakfast in bed');
  expect(inSentence('Paris by train')).toBe('Paris by train');
});
test('one draft for each person; a broken one is dropped', async () => {
  await writeDraft('u1', full);
  expect(await readDraft('u1')).toEqual(full);
  expect(await readDraft('u2')).toBeNull();
  await writeDraft('u1', null);
  expect(await readDraft('u1')).toBeNull();
  await AsyncStorage.setItem('pact.habitDraft.u1', '{"what":"x"}');
  expect(await readDraft('u1')).toBeNull();
  await AsyncStorage.setItem('pact.habitDraft.u1', '{oh');
  expect(await readDraft('u1')).toBeNull();
});
