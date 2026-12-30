import { db } from './db.ts';
import type { CoupleContext } from './db.ts';
import { ApiError, dbFail } from './errors.ts';
import { photoPathAllowed } from './pictures.ts';
import type { Picture } from './pictures.ts';

/**
 * Refuses a photo that is neither in the caller's own folder nor already chosen for this Dream
 * (a partner's photo can be sent back or framed differently).
 */
export async function checkPicture(c: CoupleContext, picture: Picture, dreamId?: string): Promise<void> {
  if (picture.kind === 'postcard' || photoPathAllowed(picture.path, c.coupleId, c.userId)) return;
  if (dreamId) {
    const [dream, offers] = await Promise.all([
      db.from('dreams').select('id').eq('id', dreamId).eq('couple_id', c.coupleId).eq('photo_path', picture.path),
      db.from('dream_offers').select('id, dreams!inner(couple_id)').eq('dream_id', dreamId)
        .eq('dreams.couple_id', c.coupleId).eq('photo_path', picture.path).limit(1),
    ]);
    dbFail(dream.error);
    dbFail(offers.error);
    if (dream.data!.length > 0 || offers.data!.length > 0) return;
  }
  throw new ApiError('invalid_input', 400, 'That photo is not in your folder.');
}
