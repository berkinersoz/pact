import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { DreamEdit } from '../../src/screens/dreamEdit';
import { dreamRow, offerRow, SAM, weekRow } from '../../test-rows';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: {} }));
jest.mock('../../src/uploadProof', () => ({ uploadProof: jest.fn(async () => 'c1/u1/new.jpg') }));
jest.mock('../../src/choosePhoto', () => ({ askPhotoSource: jest.fn(async () => 'library'), choosePhoto: jest.fn(async () => ({ uri: 'file://a.jpg' })) }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };
const { uploadProof } = jest.requireMock('../../src/uploadProof') as { uploadProof: jest.Mock };

const t = copy.dreamEdit;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const step = async (id: 'less' | 'more') => fireEvent.press(screen.getByTestId(`stepper-${id}`, { includeHiddenElements: true }));
const rename = async (name: string) => fireEvent.changeText(screen.getByLabelText(copy.dreamNew.nameLabel), name);
const open = () => render(<Providers><DreamEdit dreamId="d1" /></Providers>);
const lisbon = { kind: 'postcard', postcard: 'lisbon' };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  jest.clearAllMocks();
  resetWorld({ dreams: { dreams: [dreamRow()], offers: [] } });
  world.weeks.weeks = [weekRow(), ...[1, 2, 3, 4, 5].map((n) => weekRow({ id: `s${n}`, status: 'final', dream_id: 'd1', step_number: n }))];
  api.mockReset().mockResolvedValue({});
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

test('a new name is saved at once', async () => {
  await open();
  expect(screen.getByText('5 taken')).toBeTruthy();
  expect(button(t.save)).toBeDisabled();
  await rename('Two weeks in Lisbon ');
  await press(t.save);
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(api.mock.calls).toEqual([['saveDream', { dreamId: 'd1', name: 'Two weeks in Lisbon' }]]);
});

describe('your partner changed it while it was open here', () => {
  const concert = { postcard: 'concert' as const };
  test('what you left alone stays theirs', async () => {
    await open();
    world.dreams = { dreams: [dreamRow(concert)], offers: [] };
    await rename('Two weeks in Lisbon');
    await press(t.save);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(api.mock.calls).toEqual([['saveDream', { dreamId: 'd1', name: 'Two weeks in Lisbon' }]]);
  });
  test('the same thing: theirs is shown with a sentence, and nothing is sent over it', async () => {
    await open();
    world.dreams = { dreams: [dreamRow({ name: 'Lisbon in spring' })], offers: [] };
    await rename('Two weeks in Lisbon');
    await press(t.save);
    expect(await screen.findByText(copy.errors.changed)).toBeTruthy();
    expect(screen.getByLabelText(copy.dreamNew.nameLabel).props.value).toBe('Lisbon in spring');
    expect(api).not.toHaveBeenCalled();
    await rename('Lisbon in May');
    await press(t.save);
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(api.mock.calls).toEqual([['saveDream', { dreamId: 'd1', name: 'Lisbon in May' }]]);
  });
  test('a new number goes with their newest name and picture', async () => {
    await open();
    world.dreams = { dreams: [dreamRow({ name: 'Porto', ...concert })], offers: [] };
    await step('more');
    await press('Suggest 9 steps to Sam');
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(api.mock.calls).toEqual([['sendDreamOffer', { dreamId: 'd1', seenOfferId: null, name: 'Porto', picture: { kind: 'postcard', postcard: 'concert' }, steps: 9 }]]);
  });
});

test.each([['saved', {}], ['changed', new ApiFailure('changed', 'x')]])('closed while it saves: once it is %s, nothing else moves', async (_name, end) => {
  let finish = () => {};
  api.mockImplementation(() => new Promise((ok, no) => { finish = () => (end instanceof Error ? no(end) : ok(end)); }));
  const view = await open();
  await rename('Porto');
  await press(t.save);
  await waitFor(() => expect(api).toHaveBeenCalled());
  await view.unmount();
  await act(async () => finish());
  expect(mockRouter.back).not.toHaveBeenCalled();
  expect(mockRouter.replace).not.toHaveBeenCalled();
});

test('a new number is a question, and never below the steps taken plus one', async () => {
  await open();
  await step('less'); await step('less');
  expect(screen.getByTestId('stepper-less', { includeHiddenElements: true })).toBeDisabled();
  await press('Suggest 6 steps to Sam');
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(api.mock.calls).toEqual([['sendDreamOffer', { dreamId: 'd1', seenOfferId: null, name: 'A weekend in Lisbon', picture: lisbon, steps: 6 }]]);
});

test('both together do both; a second try only sends what is missing', async () => {
  api.mockResolvedValueOnce({}).mockRejectedValueOnce(new ApiFailure('network', 'x'));
  await open();
  await rename('Porto');
  await step('more');
  await press('Suggest 9 steps to Sam');
  expect(await screen.findByText(t.numberFailed(copy.errors.network))).toBeTruthy();
  expect(mockRouter.back).not.toHaveBeenCalled();
  await press('Suggest 9 steps to Sam');
  await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
  expect(api.mock.calls.map((c) => c[0])).toEqual(['saveDream', 'sendDreamOffer', 'sendDreamOffer']);
});

test('your own suggestion can be taken back to what you have', async () => {
  world.dreams.offers = [offerRow({ steps: 9 })];
  await open();
  await step('less');
  await press('Keep 8 steps');
  expect(api).toHaveBeenCalledWith('sendDreamOffer', expect.objectContaining({ steps: 8, seenOfferId: 'o1' }));
});

test('a saved Dream takes any number directly', async () => {
  world.partner = null;
  world.weeks.weeks = [weekRow()];
  world.dreams.dreams = [dreamRow({ status: 'saved' })];
  await open();
  await step('more');
  await press(t.save);
  await waitFor(() => expect(api).toHaveBeenCalledWith('saveDream', { dreamId: 'd1', steps: 9 }));
});

test('while it waits, a new version replaces yours; if your partner answered first, their answer is shown', async () => {
  world.dreams = { dreams: [dreamRow({ status: 'waiting' })], offers: [offerRow()] };
  world.weeks.weeks = [weekRow()];
  api.mockRejectedValueOnce(new ApiFailure('changed', 'x'));
  await open();
  await rename('Porto');
  await press('Send to Sam');
  await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/dream/answer?changed=1'));
  expect(api).toHaveBeenCalledWith('sendDreamOffer', { dreamId: 'd1', seenOfferId: 'o1', name: 'Porto', picture: lisbon, steps: 8 });
});

test('another picture: a postcard keeps the name, a photo is uploaded once saved', async () => {
  await open();
  await press(t.changePicture);
  await press('Front row concert');
  expect(screen.getByLabelText(copy.dreamNew.nameLabel).props.value).toBe('A weekend in Lisbon');
  await press(t.changePicture);
  await press(new RegExp(copy.dreamNew.ownPhoto));
  await screen.findByText(copy.dreamNew.place);
  await press(copy.dreamNew.usePhoto);
  expect(uploadProof).not.toHaveBeenCalled();
  await press(t.save);
  await waitFor(() => expect(api).toHaveBeenCalledWith('saveDream', { dreamId: 'd1', picture: { kind: 'photo', path: 'c1/u1/new.jpg', x: 0.5, y: 0.5, zoom: 1 } }));
});

test('a Dream that ended meanwhile', async () => {
  world.dreams.dreams = [dreamRow({ status: 'stopped', created_by: SAM })];
  await open();
  expect(screen.getByText(t.gone)).toBeTruthy();
});
