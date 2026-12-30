import { localDate, setupWeekOptions } from '@pact/core';
import { fireEvent, render, screen } from '@testing-library/react-native';
import NewDream from '../app/dream/new';
import { copy } from '../src/copy';
import { flushQueryUpdates, Providers } from '../test-utils';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('../src/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../src/api', () => ({ ...jest.requireActual('../src/api'), api: jest.fn(async () => ({ seasonId: 's1' })) }));
let mockExisting: string[] = [];
let mockFailed = false;
const mockRefetch = jest.fn();
jest.mock('../src/queries', () => ({
  ...jest.requireActual('../src/queries'),
  useCouple: () => (mockFailed ? { data: undefined, isError: true, refetch: mockRefetch } : {
    data: { couple: { timezone: 'Europe/London', settle_weekday: 0, settle_time: '18:00:00' }, members: [], partner: {} },
    isError: false,
    refetch: mockRefetch,
  }),
  usePactWeekStarts: () => ({ data: mockFailed ? undefined : mockExisting, isSuccess: true, isError: false, refetch: mockRefetch }),
}));
const { api } = jest.requireMock('../src/api') as { api: jest.Mock };

afterEach(flushQueryUpdates);

beforeEach(() => {
  jest.clearAllMocks();
  mockExisting = [];
  mockFailed = false;
});

const ui = () => render(<Providers><NewDream /></Providers>);

test('dream form rejects 9 stamps and defaults to 6', async () => {
  await ui();
  expect(screen.getByLabelText(copy.dream.stampsValue).props.children).toBe(6);
  const more = screen.getByLabelText(copy.dream.stampsMore);
  await fireEvent.press(more);
  await fireEvent.press(more);
  await fireEvent.press(more); // 9: refused
  expect(screen.getByLabelText(copy.dream.stampsValue).props.children).toBe(8);

  await fireEvent.changeText(screen.getByLabelText(copy.dream.titleLabel), 'A weekend away');
  await fireEvent.press(screen.getByText(copy.dream.start));
  await flushQueryUpdates();
  expect(api).toHaveBeenCalled();
  expect(api.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ stampsNeeded: 8 }));
});

test('starts the Dream with the first offered week, 6 stamps and a trimmed title', async () => {
  mockExisting = [];
  await ui();
  await fireEvent.changeText(screen.getByLabelText(copy.dream.titleLabel), '  Lisbon trip ');
  await fireEvent.press(screen.getByText(copy.dream.start));
  const expected = setupWeekOptions(localDate(new Date(), 'Europe/London'), 0, [])[0];
  await flushQueryUpdates();
  expect(api).toHaveBeenCalledWith('startSeason', {
    dreamTitle: 'Lisbon trip',
    stampsNeeded: 6,
    firstWeekStart: expected,
  });
  expect(mockReplace).toHaveBeenCalledWith('/');
});

test('stamps cannot go below 4, the title is limited to 60 and empty titles cannot start', async () => {
  await ui();
  const input = screen.getByLabelText(copy.dream.titleLabel);
  expect(input.props.maxLength).toBe(60);
  await fireEvent.press(screen.getByText(copy.dream.start));
  expect(api).not.toHaveBeenCalled();
  const less = screen.getByLabelText(copy.dream.stampsLess);
  for (let i = 0; i < 5; i++) await fireEvent.press(less);
  expect(screen.getByLabelText(copy.dream.stampsValue).props.children).toBe(4);
});

test('a server error is shown', async () => {
  const { ApiFailure } = jest.requireActual('../src/api');
  api.mockRejectedValueOnce(new ApiFailure('limit_exceeded', 'x', 409));
  await ui();
  await fireEvent.changeText(screen.getByLabelText(copy.dream.titleLabel), 'Trip');
  await fireEvent.press(screen.getByText(copy.dream.start));
  expect(await screen.findByText(copy.errors.limit_exceeded)).toBeTruthy();
});

test('the stepper buttons show the glyphs from copy', async () => {
  await ui();
  expect(screen.getByText(copy.dream.stepLessGlyph)).toBeTruthy();
  expect(screen.getByText(copy.dream.stepMoreGlyph)).toBeTruthy();
});

test('a load failure shows an error with a retry button instead of loading forever', async () => {
  mockFailed = true;
  await ui();
  expect(screen.getByText(copy.errors.loadFailed)).toBeTruthy();
  await fireEvent.press(screen.getByText(copy.errors.retry));
  expect(mockRefetch).toHaveBeenCalled();
});
