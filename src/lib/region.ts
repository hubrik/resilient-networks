// Which region's guidance the app shows, and keeping region packs on the phone.
//
// Packs bundled with the app always work. When online, the app can download
// newer versions and other regions from the backend (a public, read-only
// table, so no account is needed) and stores them in the on-phone database.
// Location is only ever used on the phone, to pick a region from the list.
import * as Location from 'expo-location';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { BUNDLED, WORLD, applyRegion, chain, info, matchRegion, type RegionInfo, type RegionPack } from '../content/regions';
import { STEPS, type Step } from '../content/steps';
import { changed, getSetting, setSetting, useQuery } from '../db';
import { isOnline } from './connectivity';
import { supabase } from './sync';

export async function getPacks(db: SQLiteDatabase): Promise<Record<string, RegionPack>> {
  const packs: Record<string, RegionPack> = {};
  for (const p of BUNDLED) packs[p.id] = p;
  const rows = await db.getAllAsync<{ id: string; version: number; body: string }>('SELECT id, version, body FROM region_packs');
  for (const r of rows) {
    if (packs[r.id] && packs[r.id].version > r.version) continue;
    try {
      packs[r.id] = JSON.parse(r.body) as RegionPack;
    } catch {}
  }
  return packs;
}

async function savePack(db: SQLiteDatabase, pack: RegionPack) {
  await db.runAsync(
    'INSERT OR REPLACE INTO region_packs (id, version, body, saved_at) VALUES (?, ?, ?, ?)',
    pack.id, pack.version, JSON.stringify(pack), Date.now(),
  );
}

export type RegionState = {
  /** null until the person has chosen, which triggers the welcome screen. */
  id: string | null;
  name: string;
  /** Follow the phone's location. */
  auto: boolean;
  /** The region the person chose as home. */
  home: string | null;
  packs: Record<string, RegionPack>;
  steps: Step[];
  ready: boolean;
};

const EMPTY: RegionState = { id: null, name: '', auto: false, home: null, packs: {}, steps: STEPS, ready: false };

export async function getRegion(db: SQLiteDatabase): Promise<RegionState> {
  const [id, auto, home, packs] = await Promise.all([
    getSetting<string | null>(db, 'region', null),
    getSetting(db, 'region_auto', false),
    getSetting<string | null>(db, 'region_home', null),
    getPacks(db),
  ]);
  const layers = chain(id ?? WORLD, packs);
  return { id, auto, home, packs, name: layers[layers.length - 1]?.name ?? '', steps: applyRegion(STEPS, layers), ready: true };
}

export const useRegion = () => useQuery(getRegion, EMPTY);

/** Regions the person can choose: on the phone, plus the online list when reachable. */
export async function listRegions(db: SQLiteDatabase): Promise<(RegionInfo & { saved: boolean })[]> {
  const packs = await getPacks(db);
  const out = new Map<string, RegionInfo & { saved: boolean }>();
  for (const p of Object.values(packs)) out.set(p.id, { ...info(p), saved: true });
  let remote = await getSetting<RegionInfo[]>(db, 'region_index', []);
  if (supabase && isOnline()) {
    const { data } = await supabase.from('region_packs').select('id, name, parent, version, bbox, blurb');
    if (data) {
      remote = data as RegionInfo[];
      await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', 'region_index', JSON.stringify(remote));
    }
  }
  for (const r of remote) if (!out.has(r.id)) out.set(r.id, { ...r, saved: false });
  // General guidance last, most local first.
  const depth = (r: RegionInfo) => {
    let d = 0;
    for (let p = r.parent; p && d < 10; p = out.get(p)?.parent) d++;
    return d;
  };
  return [...out.values()].sort((a, b) => depth(b) - depth(a) || a.name.localeCompare(b.name));
}

/** Downloads a region and the packs it builds on, plus newer versions of saved ones. Safe to call offline. */
export async function downloadRegion(db: SQLiteDatabase, id: string): Promise<boolean> {
  if (!supabase || !isOnline()) return false;
  const packs = await getPacks(db);
  let cur: string | undefined = id;
  let ok = true;
  for (let i = 0; cur && i < 10; i++) {
    const { data, error } = await supabase.from('region_packs').select('version, body').eq('id', cur).maybeSingle();
    if (error) ok = false;
    const have = packs[cur];
    if (data && (!have || data.version > have.version)) {
      const pack = data.body as RegionPack;
      await savePack(db, pack);
      packs[cur] = pack;
    }
    cur = packs[cur]?.parent;
  }
  changed();
  return ok;
}

/** The person's own choice. Also becomes their home region. */
export async function chooseRegion(db: SQLiteDatabase, id: string) {
  await setSetting(db, 'region_home', id);
  await setSetting(db, 'region', id);
  downloadRegion(db, id).catch(() => {});
}

export async function setFollowLocation(db: SQLiteDatabase, on: boolean) {
  await setSetting(db, 'region_auto', on);
  if (on) await followLocation(db, true);
  else {
    const home = await getSetting<string | null>(db, 'region_home', null);
    if (home) await setSetting(db, 'region', home);
  }
}

/** Finds the most local known region for where the phone is. Works with no connection. */
export async function locateRegion(db: SQLiteDatabase, ask: boolean, savedOnly = false): Promise<(RegionInfo & { saved: boolean }) | null> {
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted && ask) perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const pos =
      (await Location.getLastKnownPositionAsync()) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
    const regions = (await listRegions(db)).filter((r) => r.saved || !savedOnly);
    return matchRegion(pos.coords.latitude, pos.coords.longitude, regions) ?? regions.find((r) => r.id === WORLD) ?? null;
  } catch {
    return null;
  }
}

/** When "follow my location" is on, switch to the region the phone is in. */
export async function followLocation(db: SQLiteDatabase, ask = false) {
  if (!(await getSetting(db, 'region_auto', false))) return;
  let here = await locateRegion(db, ask);
  if (!here) return;
  // A region that is not on the phone yet needs a connection; otherwise use the closest saved one.
  if (!here.saved && !(await downloadRegion(db, here.id))) here = await locateRegion(db, false, true);
  if (!here) return;
  const current = await getSetting<string | null>(db, 'region', null);
  if (here.id !== current) await setSetting(db, 'region', here.id);
}

/** Run when the app opens or comes back to the front. */
export async function refreshRegion(db: SQLiteDatabase) {
  await followLocation(db);
  const id = await getSetting<string | null>(db, 'region', null);
  if (id) await downloadRegion(db, id);
}

export function RegionBridge() {
  const db = useSQLiteContext();
  useEffect(() => {
    const run = () => refreshRegion(db).catch(() => {});
    run();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => sub.remove();
  }, [db]);
  return null;
}
