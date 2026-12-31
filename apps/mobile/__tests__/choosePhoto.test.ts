import * as ImagePicker from 'expo-image-picker';
import { ActionSheetIOS } from 'react-native';
import { askPhotoSource, choosePhoto } from '../src/choosePhoto';

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(), launchCameraAsync: jest.fn(), requestCameraPermissionsAsync: jest.fn(),
}));
const picker = jest.mocked(ImagePicker);
const got = { canceled: false, assets: [{ uri: 'file://a.jpg' }] } as never;
beforeEach(() => jest.clearAllMocks());

test('the library needs no permission', async () => {
  picker.launchImageLibraryAsync.mockResolvedValue(got);
  expect(await choosePhoto('library')).toEqual({ uri: 'file://a.jpg' });
  expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null });
  expect(await choosePhoto('library')).toBe('cancelled');
});

test('the camera opens only when it is allowed', async () => {
  picker.requestCameraPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
  expect(await choosePhoto('camera')).toBe('denied');
  expect(picker.launchCameraAsync).not.toHaveBeenCalled();
  picker.requestCameraPermissionsAsync.mockResolvedValueOnce({ granted: true } as never);
  picker.launchCameraAsync.mockResolvedValue(got);
  expect(await choosePhoto('camera')).toEqual({ uri: 'file://a.jpg' });
});

test('the system menu asks where from', async () => {
  const sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation((_o, cb) => cb(1));
  expect(await askPhotoSource()).toBe('camera');
  sheet.mockImplementation((o, cb) => cb(o.cancelButtonIndex!));
  expect(await askPhotoSource()).toBeNull();
});
