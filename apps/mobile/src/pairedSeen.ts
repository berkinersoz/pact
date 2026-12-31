import AsyncStorage from '@react-native-async-storage/async-storage';

// Both people see "You are in this together" once, on each phone, for each couple they are in.
const key = (coupleId: string) => `pact.pairedSeen.${coupleId}`;

export async function readPairedSeen(coupleId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(key(coupleId))) !== null;
}

export async function markPairedSeen(coupleId: string): Promise<void> {
  await AsyncStorage.setItem(key(coupleId), '1');
}
