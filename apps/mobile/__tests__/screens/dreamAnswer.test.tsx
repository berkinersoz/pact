import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { mixOffers, type Version } from '../../src/dreamOffers';
import { DreamAnswer } from '../../src/screens/dreamAnswer';
import { DreamSuggest } from '../../src/screens/dreamEdit/Suggest';
import { dreamRow, habitRow, offerRow, SAM } from '../../test-rows';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: {} }));
jest.mock('../../src/uploadProof', () => ({ uploadProof: jest.fn() }));
jest.mock('../../src/choosePhoto', () => ({ askPhotoSource: jest.fn(async () => 'library'), choosePhoto: jest.fn(async () => ({ uri: 'file://a.jpg' })) }));
jest.mock('../../src/photoUrl', () => ({ usePhotoUrl: (path: string | null) => path && `https://x.test/${path}` }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
const { uploadProof } = jest.requireMock('../../src/uploadProof') as { uploadProof: jest.Mock };
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };

const t = copy.dreamAnswer;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const tree = (el = <DreamAnswer />) => <Providers>{el}</Providers>;
const theirs = { from_user: SAM, name: 'A week in a cabin', steps: 10 };
const photo = { picture_kind: 'photo', postcard: null, photo_path: 'c1/u2/p.jpg', photo_x: 0.4, photo_y: 0.6, photo_zoom: 2 } as const;
const waiting = (...offers: ReturnType<typeof offerRow>[]) => { world.dreams = { dreams: [dreamRow({ status: 'waiting', created_by: SAM })], offers }; };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  jest.clearAllMocks();
  resetWorld({ habits: [habitRow(), habitRow({ id: 'h2', user_id: SAM, what: 'read' }), habitRow({ id: 'h3', user_id: SAM, what: 'yoga' })] });
  api.mockReset().mockResolvedValue({ status: 'sent' });
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

test('a mix takes theirs, except where yours is picked', () => {
  const mine: Version = { name: 'A', steps: 4, picture: { kind: 'postcard', postcard: 'lisbon' } };
  const other: Version = { name: 'B', steps: 10, picture: { kind: 'postcard', postcard: 'sofa' } };
  expect(mixOffers(mine, other, {})).toEqual(other);
  expect(mixOffers(mine, other, { steps: 'yours', name: 'theirs' })).toEqual({ ...other, steps: 4 });
});

describe('a Dream from your partner', () => {
  beforeEach(() => waiting(offerRow({ ...theirs, ...photo })));

  test('yes agrees to exactly what is on screen, and leads to your habits', async () => {
    await render(tree());
    expect(screen.getByText('A dream from Sam')).toBeTruthy();
    expect(screen.getByText('Sam counts read and yoga')).toBeTruthy();
    expect(screen.getByText('Earliest arrival Mar 7, 2027')).toBeTruthy();
    await press(t.yes);
    expect(api).toHaveBeenCalledWith('agreeDream', { dreamId: 'd1', offerId: 'o1' });
    expect(await screen.findByText(t.agreed)).toBeTruthy();
    await press(t.pickHabits);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(tabs)/dream');
    expect(mockRouter.push).toHaveBeenLastCalledWith('/dream/counting');
  });

  test('a newer version while you look: it is shown with a sentence, and yes means that one', async () => {
    const view = await render(tree());
    api.mockImplementationOnce(async () => { waiting(offerRow({ ...theirs, id: 'o2', steps: 12 })); throw new ApiFailure('changed', 'x'); });
    await press(t.yes);
    await view.rerender(tree());
    expect(await screen.findByText(copy.errors.changed)).toBeTruthy();
    expect(screen.getByText('12 steps')).toBeTruthy();
    await press(t.yes);
    expect(api).toHaveBeenLastCalledWith('agreeDream', { dreamId: 'd1', offerId: 'o2' });
  });

  test('another failure stays on the question', async () => {
    api.mockRejectedValueOnce(new ApiFailure('network', 'x'));
    await render(tree());
    await press(t.yes);
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(button(t.yes)).toBeEnabled();
  });

  test('taken back meanwhile', async () => {
    waiting();
    await render(tree());
    expect(screen.getByText(copy.dreamEdit.gone)).toBeTruthy();
  });
});

describe('suggesting changes', () => {
  beforeEach(() => waiting(offerRow({ ...theirs, ...photo })));

  test('unchanged, it is a yes', async () => {
    await render(tree(<DreamSuggest />));
    expect(screen.getByText('Sam wrote 10')).toBeTruthy();
    await press(t.yesAsIs);
    expect(api).toHaveBeenCalledWith('agreeDream', { dreamId: 'd1', offerId: 'o1' });
    expect(await screen.findByText(t.agreed)).toBeTruthy();
  });

  test('changed, it goes to your partner with your line, and their photo as it was', async () => {
    await render(tree(<DreamSuggest />));
    await fireEvent.press(screen.getByTestId('stepper-less', { includeHiddenElements: true }));
    const line = screen.getByLabelText(t.lineFor('Sam'));
    expect(line.props.maxLength).toBe(80);
    await fireEvent.changeText(line, ' Sooner? ');
    await press('Send to Sam');
    expect(api).toHaveBeenCalledWith('sendDreamOffer', {
      dreamId: 'd1', seenOfferId: 'o1', name: 'A week in a cabin', steps: 9, note: 'Sooner?',
      picture: { kind: 'photo', path: 'c1/u2/p.jpg', x: 0.4, y: 0.6, zoom: 2 },
    });
    expect(await screen.findByText(t.sent('Sam'))).toBeTruthy();
  });

  test('closed while the photo is on its way: nothing is sent', async () => {
    waiting(offerRow(theirs));
    let stored = () => {};
    uploadProof.mockImplementationOnce(() => new Promise((ok) => { stored = () => ok('c1/u1/new.jpg'); }));
    const view = await render(tree(<DreamSuggest />));
    await fireEvent.press(screen.getByRole('button', { name: copy.dreamEdit.changePicture }));
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(copy.dreamNew.ownPhoto) }));
    await screen.findByText(copy.dreamNew.place);
    await press(copy.dreamNew.usePhoto);
    await press(copy.dream.sendTo('Sam'));
    expect(uploadProof).toHaveBeenCalled();
    await view.unmount();
    await act(async () => stored());
    expect(api).not.toHaveBeenCalled();
  });

  test('when it changed meanwhile, the new version is shown', async () => {
    api.mockRejectedValueOnce(new ApiFailure('changed', 'x'));
    await render(tree(<DreamSuggest />));
    await press(t.yesAsIs);
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/dream/answer?changed=1'));
  });
});

describe('answering an idea', () => {
  const mine = offerRow({ id: 'o0', status: 'answered' });
  beforeEach(() => waiting(mine, offerRow({ from_user: SAM, steps: 6, name: 'A week in Lisbon', note: 'Can we stay longer?' })));

  test('only what differs has a row; all theirs is a yes', async () => {
    await render(tree());
    expect(screen.getByText('Can we stay longer?')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: "Sam's: 6 steps" })).toBeChecked();
    expect(screen.getByText(t.allTheirs('Sam'))).toBeTruthy();
    await press(t.yesToIdea('Sam'));
    expect(api).toHaveBeenCalledWith('agreeDream', { dreamId: 'd1', offerId: 'o1' });
  });

  test('any of yours goes back', async () => {
    await render(tree());
    await fireEvent.press(screen.getByRole('radio', { name: 'Yours: 8 steps' }));
    expect(screen.getByText(t.someYours('Sam'))).toBeTruthy();
    await press(t.sendBack('Sam'));
    expect(api).toHaveBeenCalledWith('sendDreamOffer', {
      dreamId: 'd1', seenOfferId: 'o1', name: 'A week in Lisbon', steps: 8, picture: { kind: 'postcard', postcard: 'lisbon' },
    });
    expect(await screen.findByText(t.sent('Sam'))).toBeTruthy();
  });

  test('another picture has a row of its own', async () => {
    waiting(mine, offerRow({ from_user: SAM, ...photo }));
    await render(tree());
    expect(screen.getByRole('radio', { name: `Sam's: ${t.ownPhoto}` })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Yours: A weekend in Lisbon' })).toBeTruthy();
  });

  test('another number on the way: one row, and keeping yours says so', async () => {
    world.dreams = { dreams: [dreamRow({ name: 'Renamed since' })], offers: [offerRow({ from_user: SAM, steps: 10 })] };
    api.mockResolvedValue({ status: 'agreed' });
    await render(tree());
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    await fireEvent.press(screen.getByRole('radio', { name: 'Yours: 8 steps' }));
    await press('Keep 8 steps');
    expect(api).toHaveBeenCalledWith('sendDreamOffer', expect.objectContaining({ steps: 8, seenOfferId: 'o1' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  });
});
