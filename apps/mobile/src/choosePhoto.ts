import * as ImagePicker from 'expo-image-picker';
import { ActionSheetIOS, Alert } from 'react-native';
import { copy } from './copy';

export type PhotoSource = 'library' | 'camera';

/** The phone's own short menu: library, camera or neither. */
export function askPhotoSource(): Promise<PhotoSource | null> {
  const t = copy.photo;
  // A browser has no such menu, and its file picker offers the camera itself.
  if (process.env.EXPO_OS === 'web') return Promise.resolve('library');
  return new Promise((resolve) => {
    if (process.env.EXPO_OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: [t.library, t.camera, t.cancel], cancelButtonIndex: 2 },
        (i) => resolve(i === 0 ? 'library' : i === 1 ? 'camera' : null));
    } else {
      Alert.alert(t.title, undefined, [
        { text: t.cancel, style: 'cancel', onPress: () => resolve(null) },
        { text: t.camera, onPress: () => resolve('camera') },
        { text: t.library, onPress: () => resolve('library') },
      ], { cancelable: true, onDismiss: () => resolve(null) });
    }
  });
}

/** One photo from the library, which needs no permission, or from the camera, which does. */
export async function choosePhoto(from: PhotoSource): Promise<{ uri: string } | 'cancelled' | 'denied'> {
  if (from === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return 'denied';
  const options = { mediaTypes: ['images'], quality: 1 } satisfies ImagePicker.ImagePickerOptions;
  const result = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const uri = result.canceled ? undefined : result.assets[0]?.uri;
  return uri ? { uri } : 'cancelled';
}
