import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from './supabase';

const MAX_SIDE = 1600;
const QUALITY = 0.7;

/**
 * Shrinks a photo to at most 1600 px on its long side (JPEG, quality 0.7) and uploads it to the private
 * `proofs` bucket as `<coupleId>/<userId>/<uuid>.jpg`. Returns that path, which check-ins and rescues store.
 */
export async function uploadProof(coupleId: string, userId: string, uri: string): Promise<string> {
  const ref = await ImageManipulator.manipulate(uri, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE }).renderAsync();
  const small = await ref.saveAsync({ compress: QUALITY, format: SaveFormat.JPEG });
  const bytes = await (await fetch(small.uri)).arrayBuffer();
  const path = `${coupleId}/${userId}/${randomUUID()}.jpg`;
  const { error } = await supabase.storage.from('proofs').upload(path, bytes, { contentType: 'image/jpeg' });
  if (error) throw error;
  return path;
}
