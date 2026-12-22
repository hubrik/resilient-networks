// Offline maps: download an area's map once, with a connection, and keep it
// on the phone. Files come from the project's own storage (Supabase, in
// Canada): maps/index.json lists them. Nothing about the person is sent;
// every phone downloads the same files.
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { changed, getSetting, setSetting } from '../db';
import { locatePacks, packFiles, readManifest, type MapManifest, type MapPack, type SavedPack } from './core/mapstyle.ts';

const URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const BASE = URL ? `${URL}/storage/v1/object/public/maps/` : null;
export const mapsConfigured = () => !!BASE;

/** The maps the server offers. null with no connection or no server. */
export async function listMaps(): Promise<MapManifest | null> {
  if (!BASE) return null;
  try {
    const r = await fetch(`${BASE}index.json`, { cache: 'no-store' });
    return r.ok ? readManifest(await r.json()) : null;
  } catch {
    return null;
  }
}

const folder = (id: string) => new Directory(Paths.document, 'maps', id);
const savedPacks = (db: SQLiteDatabase) => getSetting<SavedPack[]>(db, 'mapPacks', []);

/** The maps on this phone. */
export const getMapPacks = async (db: SQLiteDatabase): Promise<MapPack[]> => locatePacks(await savedPacks(db), (id) => folder(id).uri);
const encode = (path: string) => path.split('/').map(encodeURIComponent).join('/');

/** Downloads one map and its letters. Replaces an older version only once the new one is complete. */
export async function downloadMap(db: SQLiteDatabase, m: MapManifest, id: string, progress?: (done: number, total: number) => void): Promise<boolean> {
  const entry = m.maps.find((x) => x.id === id);
  if (!BASE || !entry) return false;
  const files = packFiles({ file: entry.file, fonts: m.fonts, ranges: m.ranges });
  const dir = folder(id);
  try {
    for (let i = 0; i < files.length; i++) {
      progress?.(i, files.length);
      const target = new File(dir, files[i]);
      if (target.exists && (i > 0 || target.size === entry.bytes)) continue;
      target.parentDirectory.create({ intermediates: true, idempotent: true });
      await File.downloadFileAsync(BASE + encode(files[i]), target, { idempotent: true });
    }
    progress?.(files.length, files.length);
  } catch {
    return false;
  }
  const pack: SavedPack = { ...entry, fonts: m.fonts, ranges: m.ranges };
  const saved = await savedPacks(db);
  const old = saved.filter((p) => p.id !== id);
  // An older map file for this area is no longer needed.
  for (const p of saved) {
    if (p.id === id && p.file !== entry.file) {
      try {
        new File(dir, p.file).delete();
      } catch {}
    }
  }
  await setSetting(db, 'mapPacks', [...old, pack]);
  changed();
  return true;
}

export async function removeMap(db: SQLiteDatabase, id: string) {
  try {
    folder(id).delete();
  } catch {}
  await setSetting(db, 'mapPacks', (await savedPacks(db)).filter((p) => p.id !== id));
  changed();
}

export const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;
