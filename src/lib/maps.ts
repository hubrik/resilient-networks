// Offline maps: download an area's map once, with a connection, and keep it
// on the phone. Files come from the project's own storage (Supabase, in
// Canada): maps/index.json lists them. Nothing about the person is sent;
// every phone downloads the same files.
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { changed, getSetting, setSetting } from '../db';
import { BLANK_LETTERS, BLANK_SIZE, blanksFor, locatePacks, packFiles, readManifest, type MapManifest, type MapPack, type SavedPack } from './core/mapstyle.ts';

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

// Maps whose letters were filled since the app started.
const filled = new Set<string>();

/** Puts a blank file where a font has no letters, so that no name hides the others (see BLANK_LETTERS). */
function fillLetters(p: SavedPack) {
  if (filled.has(p.id)) return;
  filled.add(p.id);
  try {
    for (const font of p.fonts) {
      const dir = new Directory(folder(p.id), 'fonts', font);
      if (!dir.exists) continue;
      for (const name of blanksFor(dir.list().map((f) => f.name))) new File(dir, name).writeSync(BLANK_LETTERS);
    }
  } catch {
    // For example, no space left. The map still draws, with fewer names.
  }
}

/** The maps on this phone, ready to draw. */
export async function getMapPacks(db: SQLiteDatabase): Promise<MapPack[]> {
  const saved = await savedPacks(db);
  saved.forEach(fillLetters);
  return locatePacks(saved, (id) => folder(id).uri);
}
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
      if (target.exists && (i > 0 ? target.size >= BLANK_SIZE : target.size === entry.bytes)) continue;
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
  filled.delete(id);
  await setSetting(db, 'mapPacks', [...old, pack]);
  changed();
  return true;
}

export async function removeMap(db: SQLiteDatabase, id: string) {
  try {
    folder(id).delete();
  } catch {}
  filled.delete(id);
  await setSetting(db, 'mapPacks', (await savedPacks(db)).filter((p) => p.id !== id));
  changed();
}

export const megabytes = (bytes: number) => `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;
