// Photos of documents, belongings and damage, kept inside the encrypted
// database instead of as loose files.
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';

/** The camera and picker leave copies in the app's temporary folder. */
function discard(uri: string) {
  try {
    if (/\/caches?\//i.test(uri)) new File(uri).delete();
  } catch {}
}
export type Photo = { data: string; type: 'image/jpeg' };
async function shrink(a: ImagePicker.ImagePickerAsset): Promise<Photo> {
  const c = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > 1800) c.resize(a.width >= a.height ? { width: 1800 } : { height: 1800 });
  const out = await (await c.renderAsync()).saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  discard(out.uri);
  discard(a.uri);
  if (!out.base64) throw new Error('That photo could not be read. Try another one.');
  return { data: out.base64, type: 'image/jpeg' };
}
/** Takes or chooses photos. Empty when the person cancels. */
export async function getPhotos(camera: boolean, many = false): Promise<Photo[]> {
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error("The camera is turned off for this app in your phone's settings.");
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, allowsMultipleSelection: many && !camera };
  const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled) return [];
  const out: Photo[] = [];
  for (const a of res.assets) out.push(await shrink(a)); // one at a time, to spare small phones
  return out;
}
export const savePhoto = (db: SQLiteDatabase, id: string, p: Photo) =>
  db.runAsync('INSERT OR REPLACE INTO files (id, type, data) VALUES (?, ?, ?)', id, p.type, p.data);
export const uri = (p: Photo) => `data:${p.type};base64,${p.data}`;

/** The address to show for a stored photo ("db:id"), or an older one kept as a file. */
export function usePhoto(ref: string): string | null {
  const db = useSQLiteContext();
  const [src, setSrc] = useState<string | null>(null);
  const stored = ref.startsWith('db:');
  useEffect(() => {
    if (!stored) return;
    let live = true;
    db.getFirstAsync<Photo>('SELECT type, data FROM files WHERE id = ?', ref.slice(3)).then((p) => live && setSrc(p ? uri(p) : null), () => {});
    return () => {
      live = false;
    };
  }, [db, ref, stored]);
  return stored ? src : ref;
}
