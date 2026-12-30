import { uploadProof } from '../src/uploadProof';

const mockSave = jest.fn();
const mockRender = jest.fn();
const mockManipulate = jest.fn();
jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: (...a: unknown[]) => mockManipulate(...a) },
  SaveFormat: { JPEG: 'jpeg' },
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid-1' }));
const mockUpload = jest.fn();
const mockFrom = jest.fn();
jest.mock('../src/supabase', () => ({ supabase: { storage: { from: (b: string) => mockFrom(b) } } }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSave.mockResolvedValue({ uri: 'file:///small.jpg' });
  mockRender.mockResolvedValue({ saveAsync: mockSave });
  mockManipulate.mockReturnValue({ renderAsync: mockRender });
  mockUpload.mockResolvedValue({ error: null });
  mockFrom.mockReturnValue({ upload: mockUpload });
  global.fetch = jest.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) })) as never;
});

test('resizes to 1600px max as JPEG 0.7, uploads to <couple>/<user>/<uuid>.jpg and returns the path', async () => {
  const path = await uploadProof('c1', 'u1', 'file:///big.heic');
  expect(mockManipulate).toHaveBeenCalledWith('file:///big.heic', { maxWidth: 1600, maxHeight: 1600 });
  expect(mockSave).toHaveBeenCalledWith({ compress: 0.7, format: 'jpeg' });
  expect(mockFrom).toHaveBeenCalledWith('proofs');
  expect(path).toBe('c1/u1/uuid-1.jpg');
  expect(mockUpload).toHaveBeenCalledWith('c1/u1/uuid-1.jpg', expect.any(ArrayBuffer), { contentType: 'image/jpeg' });
});

test('throws when the upload fails', async () => {
  mockUpload.mockResolvedValue({ error: new Error('boom') });
  await expect(uploadProof('c1', 'u1', 'file:///a.jpg')).rejects.toThrow('boom');
});
