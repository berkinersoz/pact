import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { DreamNew } from '../../src/screens/dreamNew';
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { dreamRow, habitRow, SAM } from '../../test-rows';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: {} }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
jest.mock('../../src/uploadProof', () => ({ uploadProof: jest.fn(async () => 'c1/u1/new.jpg') }));
jest.mock('../../src/choosePhoto', () => ({ askPhotoSource: jest.fn(), choosePhoto: jest.fn() }));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };
const { uploadProof } = jest.requireMock('../../src/uploadProof') as { uploadProof: jest.Mock };
const photo = jest.requireMock('../../src/choosePhoto') as { askPhotoSource: jest.Mock; choosePhoto: jest.Mock };

const t = copy.dreamNew;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => fireEvent.press(button(name));
const name = () => screen.getByLabelText(t.nameLabel);
const open = () => render(<Providers><DreamNew /></Providers>);
const calls = (action: string) => api.mock.calls.filter((c) => c[0] === action).map((c) => c[1]);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
  jest.clearAllMocks();
  resetWorld();
  api.mockReset().mockImplementation(async (action) => (action === 'saveDream' ? { dreamId: 'd9' } : { status: 'sent', offerId: 'o9' }));
  photo.askPhotoSource.mockResolvedValue('library');
  photo.choosePhoto.mockResolvedValue({ uri: 'file://a.jpg' });
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

const toSteps = async (postcard = 'A weekend in Lisbon') => { await press(postcard); await press(t.next); };
const toSign = async () => { await toSteps(); await press(t.next); await press(t.next); };

describe('1: the name and the picture', () => {
  test('Next waits for a name and a picture, and says which is missing', async () => {
    await open();
    expect(button(t.next)).toBeDisabled();
    await fireEvent.changeText(name(), 'Two weeks in Japan');
    expect(button(t.needsPicture)).toBeDisabled();
    await press('Front row concert');
    expect(button(t.next)).toBeEnabled();
    expect(name().props.maxLength).toBe(60);
  });

  test.each([['A weekend in Lisbon', '8 steps'], ['Front row concert', '6 steps'], ['The tasting menu', '4 steps'], ['A sofa we both love', '12 steps']])(
    '%s brings its name and %s', async (title, steps) => {
      await open();
      await press(title);
      expect(name().props.value).toBe(title);
      expect(button(title)).toBeSelected();
      await press(t.next);
      expect(screen.getByLabelText(t.stepsLabel).props.accessibilityValue).toEqual({ text: steps });
    });

  test('a name you typed stays; a postcard’s own name is swapped', async () => {
    await open();
    await press('A weekend in Lisbon');
    await press('The tasting menu');
    expect(name().props.value).toBe('The tasting menu');
    await fireEvent.changeText(name(), 'Our tenth year');
    await press('A sofa we both love');
    expect(name().props.value).toBe('Our tenth year');
  });

  test('your own photo goes into its frame first', async () => {
    await open();
    await press(new RegExp(t.ownPhoto));
    expect(await screen.findByText(t.place)).toBeTruthy();
    expect(screen.getByText(t.private('Sam'))).toBeTruthy();
    await press(t.usePhoto);
    expect(name().props.value).toBe(t.unnamed);
    expect(button(t.next)).toBeEnabled();
  });

  test('closing the menu changes nothing; no camera says how to allow it', async () => {
    photo.askPhotoSource.mockResolvedValueOnce(null);
    await open();
    await press(new RegExp(t.ownPhoto));
    expect(photo.choosePhoto).not.toHaveBeenCalled();
    photo.choosePhoto.mockResolvedValueOnce('denied');
    await press(new RegExp(t.ownPhoto));
    expect(await screen.findByText(copy.photo.denied)).toBeTruthy();
    expect(button(copy.photo.settings)).toBeTruthy();
  });
});

test('2: 4 to 12 steps, shortcuts, and the earliest arrival', async () => {
  await open();
  await toSteps();
  expect(screen.getByText(/Feb 21/)).toBeTruthy();
  await press(t.short);
  expect(screen.getByText(/Jan 24/)).toBeTruthy();
  expect(screen.getByTestId('stepper-less', { includeHiddenElements: true })).toBeDisabled();
  await press(t.big);
  expect(button(t.big)).toBeSelected();
  expect(screen.getByTestId('stepper-more', { includeHiddenElements: true })).toBeDisabled();
  await fireEvent.press(screen.getByTestId('stepper-less', { includeHiddenElements: true }));
  expect(screen.getByLabelText(t.stepsLabel).props.accessibilityValue).toEqual({ text: '11 steps' });
});

describe('3: the habits that count', () => {
  test('only yours can be switched, and one is needed', async () => {
    world.habits = [habitRow({ counts_toward_dream: false }), habitRow({ id: 'h2', user_id: SAM, what: 'read', counts_toward_dream: false }),
      habitRow({ id: 'h3', status: 'resting', what: 'nap' })];
    await open();
    await toSteps();
    await press(t.next);
    expect(screen.getByText(t.theyPick('Sam'))).toBeTruthy();
    expect(screen.queryByText('Nap')).toBeNull();
    expect(button(t.pickOne)).toBeDisabled();
    expect(screen.getAllByRole('switch')).toHaveLength(1);
    await fireEvent(screen.getByRole('switch', { name: 'Go for a run' }), 'valueChange', true);
    await waitFor(() => expect(calls('updateHabit')).toEqual([{ habitId: 'h1', countsTowardDream: true }]));
  });

  test('a new habit for this Dream opens the sentence, and is there on the way back', async () => {
    world.habits = [];
    const r = await open();
    await toSteps('Front row concert');
    await press(t.next);
    await press(t.newHabit);
    expect(mockRouter.push).toHaveBeenCalledWith('/habit/new?dream=Front%20row%20concert');
    world.habits = [habitRow({ status: 'waiting', sealed: false })];
    await r.rerender(<Providers><DreamNew /></Providers>);
    expect(screen.getByRole('switch', { name: 'Go for a run' })).toBeTruthy();
    await press(t.next);
    expect(screen.getByText('Front row concert')).toBeTruthy();
  });
  test('with three habits there is no room for a new one', async () => {
    world.habits = ['a', 'b', 'c'].map((id) => habitRow({ id }));
    await open();
    await toSteps();
    await press(t.next);
    expect(screen.queryByRole('button', { name: t.newHabit })).toBeNull();
  });

  test('without habits it goes on', async () => {
    world.habits = [];
    await open();
    await toSteps();
    await press(t.next);
    expect(screen.getByText(t.noHabits)).toBeTruthy();
    await press(t.next);
    expect(screen.getByText(t.ready)).toBeTruthy();
  });
});

describe('4: signing', () => {
  test('it saves, asks the partner, and leads to the path', async () => {
    await open();
    await toSign();
    expect(screen.getByLabelText('Step 4 of 4')).toBeTruthy();
    expect(screen.getByText('8 steps. Earliest arrival Feb 21, 2027.')).toBeTruthy();
    await press(t.send('Sam'));
    expect(await screen.findByText(t.sent('Sam'))).toBeTruthy();
    const dream = { name: 'A weekend in Lisbon', picture: { kind: 'postcard', postcard: 'lisbon' }, steps: 8 };
    expect(calls('saveDream')).toEqual([dream]);
    expect(calls('sendDreamOffer')).toEqual([{ ...dream, dreamId: 'd9', seenOfferId: null }]);
    await press(t.seePath);
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(tabs)/dream');
  });

  test('while it is sent the page stays as it is, also once the Dream shows up', async () => {
    let finish = () => {};
    api.mockImplementation((action) => (action === 'saveDream' ? Promise.resolve({ dreamId: 'd9' })
      : new Promise((ok) => { world.dreams = { dreams: [dreamRow({ id: 'd9', status: 'waiting' })], offers: [] }; finish = () => ok({ status: 'sent' }); })));
    const view = await open();
    await toSign();
    await press(t.send('Sam'));
    await waitFor(() => expect(calls('sendDreamOffer')).toHaveLength(1));
    await view.rerender(<Providers><DreamNew /></Providers>);
    expect(screen.queryByRole('button', { name: t.save })).toBeNull();
    expect(screen.getByText('Sam')).toBeTruthy();
    await act(async () => finish());
    expect(button(t.seePath)).toBeTruthy();
  });
  test('a second try after a failed send keeps everything, with one Dream and one upload', async () => {
    await open();
    await press(new RegExp(t.ownPhoto));
    await screen.findByText(t.place);
    // A tall photo, dragged up as far as it goes.
    const image = screen.root!.queryAll((n) => n.type === 'ViewManagerAdapter_ExpoImage')[0]!;
    await act(async () => image.props.onLoad({ nativeEvent: { source: { width: 300, height: 900 } } }));
    const { handlers } = getByGestureTestId('place-photo') as unknown as { handlers: Record<string, (...a: unknown[]) => void> };
    await act(async () => {
      handlers.onEnd!({ translationX: 0, translationY: -5000 });
      await new Promise((r) => setTimeout(r, 20));
    });
    await press(t.usePhoto);
    await fireEvent.changeText(name(), 'Our tenth year');
    await press(t.next); await press(t.next); await press(t.next);
    api.mockImplementationOnce(async () => ({ dreamId: 'd9' })).mockRejectedValueOnce(new ApiFailure('network', 'x'));
    await press(t.send('Sam'));
    expect(await screen.findByText(copy.errors.network)).toBeTruthy();
    expect(screen.getByText('Our tenth year')).toBeTruthy();
    await press(t.send('Sam'));
    await screen.findByText(t.sent('Sam'));
    expect(calls('saveDream').filter((d) => !d.dreamId)).toHaveLength(1);
    expect(uploadProof).toHaveBeenCalledTimes(1);
    const [first, second] = calls('sendDreamOffer');
    expect(second).toEqual(first);
    expect(second).toMatchObject({ dreamId: 'd9', name: 'Our tenth year', picture: { kind: 'photo', path: 'c1/u1/new.jpg', x: 0.5, zoom: 1 } });
    expect(second.picture.y).toBeGreaterThan(0.7);
  });

  test('a photo that won’t upload says so, and saves nothing', async () => {
    uploadProof.mockRejectedValueOnce(new Error('storage'));
    await open();
    await press(new RegExp(t.ownPhoto));
    await screen.findByText(t.place);
    await press(t.usePhoto);
    await press(t.next); await press(t.next); await press(t.next);
    await press(t.send('Sam'));
    expect(await screen.findByText(copy.photo.failed)).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  test.each([
    ['alone', () => { world.partner = null; }],
    ['with a Dream on the way', () => { world.dreams = { dreams: [dreamRow()], offers: [] }; }],
  ])('%s it is saved for later, in three steps', async (_, given) => {
    given();
    await open();
    await toSteps();
    await press(t.next);
    expect(screen.getByLabelText('Step 3 of 3')).toBeTruthy();
    await press(t.save);
    await waitFor(() => expect(mockRouter.dismissTo).toHaveBeenCalledWith('/(tabs)/dream'));
    expect(calls('sendDreamOffer')).toEqual([]);
  });
});

test('back keeps what was chosen; the first screen closes', async () => {
  await open();
  await toSteps();
  await press(t.big);
  await press(copy.nav.back);
  expect(name().props.value).toBe('A weekend in Lisbon');
  await press(t.next);
  expect(screen.getByLabelText(t.stepsLabel).props.accessibilityValue).toEqual({ text: '12 steps' });
  await press(copy.nav.back);
  await press(copy.nav.close);
  expect(mockRouter.back).toHaveBeenCalled();
});
