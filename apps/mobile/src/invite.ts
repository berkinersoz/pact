import AsyncStorage from '@react-native-async-storage/async-storage';

/** An invite code opened from a link before sign-in, kept until the join screen uses it. */
export const PENDING_INVITE_KEY = 'pact.pendingInvite';

export const INVITE_LENGTH = 8;

/** 'KQ7M4RTP' as 'KQ7M 4RTP', easier to read out. */
export function showInviteCode(code: string): string {
  return code.replace(/^(.{4})(.+)$/, '$1 $2');
}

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
