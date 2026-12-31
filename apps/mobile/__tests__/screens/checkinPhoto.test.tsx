import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ApiFailure } from '../../src/api';
import { copy } from '../../src/copy';
import { flushQueryUpdates, Providers } from '../../test-utils';
import { resetWorld, world } from '../../test-world';
import { CheckinPhoto } from '../../src/screens/checkinPhoto';
import { checkinRow, habitWeekRow } from '../../test-rows';

jest.mock('expo-haptics');
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/supabase', () => ({ supabase: {} }));
jest.mock('../../src/api', () => ({ ...jest.requireActual('../../src/api'), api: jest.fn() }));
jest.mock('../../src/queries', () => require('../../test-world').queriesWith(jest.requireActual('../../src/queries')));
const { api } = jest.requireMock('../../src/api') as { api: jest.Mock };

const at = (now: string) => jest.useFakeTimers({ now: new Date(now), doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'queueMicrotask', 'nextTick'] });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => { await fireEvent.press(button(name)); await flushQueryUpdates(); };
const nothing = (name: string | RegExp) => expect(screen.queryByRole('button', { name })).toBeNull();
beforeEach(() => {
  at('2026-12-31T12:00:00Z');
  jest.clearAllMocks();
  resetWorld();
  world.weeks.habitWeeks = [habitWeekRow()];
  api.mockReset().mockResolvedValue({});
});
afterEach(async () => { await flushQueryUpdates(); jest.useRealTimers(); });

jest.mock('../../src/uploadProof', () => ({ uploadProof: jest.fn() }));
jest.mock('../../src/choosePhoto', () => ({ askPhotoSource: jest.fn(async () => 'library'), choosePhoto: jest.fn(async () => ({ uri: 'file://a.jpg' })) }));
jest.mock('../../src/photoUrl', () => ({ usePhotoUrl: (path: string | null) => path && `https://x/${path}` }));
const { uploadProof } = jest.requireMock('../../src/uploadProof') as { uploadProof: jest.Mock };
const t = copy.checkinPhoto;
const open = (date = '2026-12-31') => render(<Providers><CheckinPhoto id="h1" date={date} /></Providers>);
beforeEach(() => { uploadProof.mockReset().mockResolvedValue('c1/u1/a.jpg'); });

test('choose, look, add to today', async () => {
  await open();
  expect(screen.getByText('Only you and Sam see it.')).toBeTruthy();
  await press(t.choose);
  expect(screen.getByTestId('photo').props.source).toMatchObject([{ uri: 'file://a.jpg' }]);
  expect(screen.getByText('Thursday, December 31')).toBeTruthy();
  expect(button(t.another)).toBeEnabled();
  await press(t.addToday);
  expect(uploadProof).toHaveBeenCalledWith('c1', 'u1', 'file://a.jpg');
  expect(api.mock.calls).toEqual([['checkIn', { habitId: 'h1', localDate: '2026-12-31', photoPath: 'c1/u1/a.jpg' }]]);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('an earlier day is named', async () => {
  await open('2026-12-29');
  await press(t.choose);
  expect(button('Add to Tuesday')).toBeTruthy();
});
test('a failed upload keeps the photo; what is uploaded isn’t sent twice', async () => {
  uploadProof.mockRejectedValueOnce(new Error('offline'));
  api.mockRejectedValueOnce(new ApiFailure('network', ''));
  await open();
  await press(t.choose);
  await press(t.addToday);
  expect(screen.getByText(copy.photo.failed)).toBeTruthy();
  expect(api).not.toHaveBeenCalled();
  await press(t.addToday);
  expect(screen.getByText(copy.errors.network)).toBeTruthy();
  expect(mockRouter.back).not.toHaveBeenCalled();
  await press(t.addToday);
  expect(uploadProof).toHaveBeenCalledTimes(2);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
test('one that is there already is only shown', async () => {
  world.weeks.checkins = [checkinRow('2026-12-31', { photo_path: 'c1/u1/b.jpg' })];
  await open();
  expect(screen.getByTestId('photo').props.source).toMatchObject([{ uri: 'https://x/c1/u1/b.jpg' }]);
  nothing(t.another); nothing(t.choose); nothing(t.addToday);
});
test('closed while it saves: nothing else is closed later', async () => {
  let done!: (path: string) => void;
  uploadProof.mockReturnValue(new Promise((r) => { done = r; }));
  const r = await open();
  await press(t.choose);
  await press(t.addToday);
  await press(copy.nav.close);
  await r.unmount();
  await act(async () => done('c1/u1/a.jpg'));
  await flushQueryUpdates();
  expect(api).toHaveBeenCalledTimes(1);
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
});
