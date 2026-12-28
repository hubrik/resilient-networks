// The photo a group shows for itself. An organizer sets it, and it travels sealed to every member.
import { THUMB_MAX } from './pets.ts';

/** Reads the photo, as JPEG in base64. It may come from another phone, so it is not taken on trust. */
export function groupPhoto(data: unknown): string | undefined {
  const p = (data as { photo?: unknown } | null)?.photo;
  return typeof p === 'string' && p.length <= THUMB_MAX && /^[A-Za-z0-9+/=]+$/.test(p) ? p : undefined;
}
