// Small photos of people and groups. A person's is kept in the encrypted database and never sent anywhere;
// a group's is an entry in that group, for its members.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { SQLiteDatabase } from 'expo-sqlite';
import { changed } from '../db';
import { groupPhoto } from './core/groupphoto.ts';
import { discard } from './files';

const idOf = (person: string) => `person:${person}`;

/** By person. Each is ready to show as an image. */
export async function getFaces(db: SQLiteDatabase, person?: string): Promise<Record<string, string>> {
  const rows = person
    ? await db.getAllAsync<{ id: string; data: string }>('SELECT id, data FROM files WHERE id = ?', idOf(person))
    : await db.getAllAsync<{ id: string; data: string }>("SELECT id, data FROM files WHERE id LIKE 'person:%'");
  return Object.fromEntries(rows.map((r) => [r.id.slice(idOf('').length), faceUri(r.data)]));
}
export const faceUri = (data: string) => `data:image/jpeg;base64,${data}`;

export async function setFace(db: SQLiteDatabase, person: string, data: string | null) {
  if (data) await db.runAsync("INSERT OR REPLACE INTO files (id, type, data) VALUES (?, 'image/jpeg', ?)", idOf(person), data);
  else await db.runAsync('DELETE FROM files WHERE id = ?', idOf(person));
  changed();
}

/** The photo each group shows for itself, by group. The newest counts, if two organizers set one at the same time. */
export async function getGroupFaces(db: SQLiteDatabase, group?: string): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ group_id: string; data: string }>("SELECT group_id, data FROM items WHERE kind = 'face' AND removed = 0 AND group_id = coalesce(?, group_id) ORDER BY at", group ?? null);
  return Object.fromEntries(rows.flatMap((r) => {
    const photo = groupPhoto(JSON.parse(r.data));
    return photo ? [[r.group_id, faceUri(photo)]] : [];
  }));
}

/** Tried in turn until one is small enough. */
const SIZES: [side: number, compress: number][] = [[320, 0.7], [320, 0.5], [240, 0.5], [180, 0.4], [120, 0.3]];
/** A small copy of a photo on this phone. The camera, picker and contacts leave theirs in the app's temporary folder, so those are cleared. */
export async function shrinkFace(uri: string, max = 32_000): Promise<string> {
  try {
    for (const [side, compress] of SIZES) {
      const c = ImageManipulator.manipulate(uri);
      c.resize({ width: side });
      const out = await (await c.renderAsync()).saveAsync({ compress, format: SaveFormat.JPEG, base64: true });
      discard(out.uri);
      if (out.base64 && out.base64.length <= max) return out.base64;
    }
  } finally {
    discard(uri);
  }
  throw new Error('That photo could not be used. Try another one.');
}

/** Takes or chooses one photo, cut to a square by the person. Null when they cancel. */
export async function pickFace(camera: boolean, max?: number): Promise<string | null> {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error("The camera is turned off for this app in your phone's settings.");
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsEditing: true, aspect: [1, 1] };
  const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return res.canceled ? null : shrinkFace(res.assets[0].uri, max);
}
