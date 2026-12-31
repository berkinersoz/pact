import { useRef } from 'react';
import { usePhotoUrl } from './photoUrl';
import type { PictureColumns } from './types';
import type { Picture } from './ui/DreamPicture';
import { uploadProof } from './uploadProof';

/** What the API takes for a Dream's picture. */
export type PicturePayload = { kind: 'postcard'; postcard: string } | { kind: 'photo'; path: string; x: number; y: number; zoom: number };

/** A picture being chosen. A photo has a `path` once it is stored, and only then. */
export type ChosenPicture = { kind: 'postcard'; postcard: string } | { kind: 'photo'; uri: string; path?: string; x: number; y: number; zoom: number };
export type ChosenPhoto = Extract<ChosenPicture, { kind: 'photo' }>;

const spotOf = (r: PictureColumns) => ({ x: r.photo_x ?? 0.5, y: r.photo_y ?? 0.5, zoom: r.photo_zoom ?? 1 });

/** A stored picture, ready to draw. The frame stays empty until a photo's address is there. */
export function usePicture(row: PictureColumns | null): Picture & { path?: string } {
  const path = row?.picture_kind === 'photo' ? row.photo_path : null;
  const uri = usePhotoUrl(path);
  return row && path ? { kind: 'photo', uri: uri ?? '', path, ...spotOf(row) } : { kind: 'postcard', postcard: row?.postcard ?? '' };
}

export function payloadOf(row: PictureColumns): PicturePayload {
  return row.picture_kind === 'photo' && row.photo_path
    ? { kind: 'photo', path: row.photo_path, ...spotOf(row) }
    : { kind: 'postcard', postcard: row.postcard ?? '' };
}

export function samePicture(a: PicturePayload, b: PicturePayload): boolean {
  if (a.kind === 'photo' && b.kind === 'photo') return a.path === b.path && a.x === b.x && a.y === b.y && a.zoom === b.zoom;
  return a.kind === 'postcard' && b.kind === 'postcard' && a.postcard === b.postcard;
}

/** Turns the chosen picture into what the API takes. Each photo is uploaded once, however often sending is tried. */
export function useStoredPicture(coupleId: string, userId: string): (picture: ChosenPicture) => Promise<PicturePayload> {
  const stored = useRef(new Map<string, string>());
  return async (picture) => {
    if (picture.kind === 'postcard') return { kind: 'postcard', postcard: picture.postcard };
    const { uri, x, y, zoom } = picture;
    const path = picture.path ?? stored.current.get(uri) ?? (await uploadProof(coupleId, userId, uri));
    stored.current.set(uri, path);
    return { kind: 'photo', path, x, y, zoom };
  };
}
