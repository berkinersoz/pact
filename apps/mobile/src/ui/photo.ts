/** Which part of a photo shows: the centre as a share of its width and height, and how far it is enlarged. */
export type PhotoSpot = { x: number; y: number; zoom: number };

export const ZOOM_MAX = 4;

type Size = { width: number; height: number };

/** The size at which a photo of this proportion (width / height) just covers the frame. */
export function photoSize(frame: Size, photoRatio: number): Size {
  const frameRatio = frame.width / frame.height;
  return photoRatio > frameRatio
    ? { width: frame.height * photoRatio, height: frame.height }
    : { width: frame.width, height: frame.width / photoRatio };
}

/** The nearest spot at which the photo covers the whole frame. */
export function clampSpot(s: PhotoSpot, photoRatio: number, frameRatio: number): PhotoSpot {
  'worklet';
  const zoom = Math.min(ZOOM_MAX, Math.max(1, s.zoom));
  const halfX = 0.5 / (Math.max(1, photoRatio / frameRatio) * zoom);
  const halfY = 0.5 / (Math.max(1, frameRatio / photoRatio) * zoom);
  return { x: Math.min(1 - halfX, Math.max(halfX, s.x)), y: Math.min(1 - halfY, Math.max(halfY, s.y)), zoom };
}
