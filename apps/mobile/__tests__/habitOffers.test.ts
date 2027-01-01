import { differences, mixTerms } from '../src/habitOffers';

const mine = { target: 4, cue: 'after dinner', favourId: 'a' };
const theirs = { target: 3, cue: 'after dinner', favourId: 'b' };

test('only what differs, in the order it is shown', () => {
  expect(differences(mine, theirs)).toEqual(['target', 'favourId']);
  expect(differences(mine, { ...mine, cue: 'before bed' })).toEqual(['cue']);
  expect(differences(mine, { ...mine })).toEqual([]);
});
test('theirs, except for what was picked from yours', () => {
  expect(mixTerms(mine, theirs, {})).toEqual(theirs);
  expect(mixTerms(mine, theirs, { target: 'yours', favourId: 'theirs' })).toEqual({ ...theirs, target: 4 });
});
