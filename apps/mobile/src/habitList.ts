import AsyncStorage from '@react-native-async-storage/async-storage';

// Whether someone sees their habits as a list instead of seals. Kept on the phone.
const key = (userId: string) => `pact.habitList.${userId}`;

export const readCollapsed = async (userId: string): Promise<boolean> => (await AsyncStorage.getItem(key(userId))) === '1';
export const writeCollapsed = (userId: string, on: boolean): Promise<void> => AsyncStorage.setItem(key(userId), on ? '1' : '0');
