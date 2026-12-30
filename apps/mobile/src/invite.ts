import AsyncStorage from '@react-native-async-storage/async-storage';

/** An invite code opened from a link before sign-in, kept until the join screen uses it. */
export const PENDING_INVITE_KEY = 'pact.pendingInvite';

/** Invite codes are 8 chars of A-HJ-NP-Z2-9; links may arrive lower-case or spaced. */
export function normalizeInviteCode(raw: string): string {
  return raw.replace(/[\s-]/g, '').toUpperCase();
}

export async function savePendingInvite(code: string): Promise<void> {
  await AsyncStorage.setItem(PENDING_INVITE_KEY, code);
}

export async function readPendingInvite(): Promise<string | null> {
  return AsyncStorage.getItem(PENDING_INVITE_KEY);
}

export async function clearPendingInvite(): Promise<void> {
  await AsyncStorage.removeItem(PENDING_INVITE_KEY);
}
