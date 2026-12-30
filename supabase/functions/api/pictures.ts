import type { z } from 'zod';
import type { pictureSchema } from './schemas.ts';

/** An uploaded photo must live in the caller's own folder: `<coupleId>/<userId>/<file>`. */
export function photoPathAllowed(path: string, coupleId: string, userId: string): boolean {
  const prefix = `${coupleId}/${userId}/`;
  if (!path.startsWith(prefix) || path.includes('..') || path.includes('\\')) return false;
  const rest = path.slice(prefix.length);
  return rest.length > 0 && !rest.startsWith('/') && !rest.includes('//') && !rest.endsWith('/');
}

export type Picture = z.infer<typeof pictureSchema>;

/** A Dream's picture as its table columns. */
export function pictureColumns(p: Picture) {
  return p.kind === 'postcard'
    ? { picture_kind: p.kind, postcard: p.postcard, photo_path: null, photo_x: null, photo_y: null, photo_zoom: null }
    : { picture_kind: p.kind, postcard: null, photo_path: p.path, photo_x: p.x, photo_y: p.y, photo_zoom: p.zoom };
}
