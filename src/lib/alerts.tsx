// Official alerts, straight from the agencies' public feeds to the phone and
// kept for offline. The phone asks about the whole region, so the agencies
// never learn where it is; whether an alert covers this spot, or a place saved on it, is worked out here.
import * as Location from 'expo-location';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { chain, type RegionPack } from '../content/regions';
import { getSetting, useQuery } from '../db';
import { refreshed } from '../db/bus';
import { byConcern, evacuations, together, touch, weatherAlerts, type Alert, type Touch } from './core/alerts.ts';
import { getRegion } from './region';
import { getSpots } from './spots';
import { isOnline } from './sync';

type Source = { key: string; name: string; applies: (ids: string[]) => boolean; url: (b: NonNullable<RegionPack['bbox']>) => string; read: (body: unknown) => Alert[] };
const SOURCES: Source[] = [
  {
    key: 'evac', name: 'BC evacuation orders and alerts', applies: (ids) => ids.includes('ca-bc'), read: evacuations,
    url: (b) => 'https://services6.arcgis.com/ubm4tcTYICKBpist/arcgis/rest/services/Evacuation_Orders_and_Alerts/FeatureServer/0/query?where=1%3D1' +
      `&geometry=${b.join(',')}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outSR=4326&f=geojson&maxAllowableOffset=0.0005` +
      '&outFields=EMRG_OAA_SYSID,EVENT_NAME,EVENT_TYPE,ORDER_ALERT_NAME,ORDER_ALERT_STATUS,ISSUING_AGENCY,DATE_MODIFIED',
  },
  {
    key: 'wx', name: 'Environment Canada weather', applies: (ids) => ids.some((i) => i === 'ca' || i.startsWith('ca-')), read: (b) => weatherAlerts(b, Date.now()),
    url: (b) => `https://api.weather.gc.ca/collections/weather-alerts/items?f=json&limit=200&bbox=${b.join(',')}`,
  },
];
type Saved = { region: string; at: number; failed: boolean; alerts: Alert[] };
export type AlertState = {
  /** Sources that cover this region, with when each last answered. */
  sources: { key: string; name: string; at: number; failed: boolean }[];
  /** The same alert for several areas is shown once. What applies to this person comes first. */
  alerts: (Alert & Touch)[];
  region: string; ready: boolean;
};
const NONE: AlertState = { sources: [], alerts: [], region: '', ready: false };
const save = (db: SQLiteDatabase, key: string, v: unknown) => db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(v));

async function area(db: SQLiteDatabase) {
  const r = await getRegion(db);
  const layers = r.id ? chain(r.id, r.packs) : [];
  const ids = layers.map((l) => l.id);
  return { id: r.id ?? '', name: r.name, box: [...layers].reverse().find((l) => l.bbox)?.bbox, sources: SOURCES.filter((s) => s.applies(ids)) };
}

/** Whether anyone publishes alerts for this region that the app can read. */
export const hasAlerts = async (db: SQLiteDatabase) => (await area(db)).sources.length > 0;

let running: Promise<void> | null = null;
export const checkAlerts = (db: SQLiteDatabase) => (running ??= check(db).catch(() => {}).finally(() => {
  running = null;
}));
async function check(db: SQLiteDatabase) {
  const a = await area(db);
  if (!a.box || !isOnline()) return;
  await Promise.all(a.sources.map(async (s) => {
    const key = `alerts:${s.key}`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20_000);
    try {
      const res = await fetch(s.url(a.box!), { signal: ctrl.signal });
      if (!res.ok) throw new Error(String(res.status));
      await save(db, key, { region: a.id, at: Date.now(), failed: false, alerts: s.read(await res.json()) } satisfies Saved);
    } catch {
      const old = await getSetting<Saved | null>(db, key, null);
      if (old) await save(db, key, { ...old, failed: true });
      else await save(db, key, { region: a.id, at: 0, failed: true, alerts: [] } satisfies Saved);
    } finally {
      clearTimeout(timer);
    }
  }));
  // Only if location is already allowed; this never asks.
  if ((await Location.getForegroundPermissionsAsync().catch(() => null))?.granted) {
    const p = await Location.getLastKnownPositionAsync().catch(() => null);
    if (p) await save(db, 'lastPlace', { lat: p.coords.latitude, lon: p.coords.longitude });
  }
  refreshed();
}

async function load(db: SQLiteDatabase): Promise<AlertState> {
  const a = await area(db);
  const place = await getSetting<{ lat: number; lon: number } | null>(db, 'lastPlace', null);
  const spots = await getSpots(db);
  const sources: AlertState['sources'] = [];
  const merged = new Map<string, Alert & Touch>();
  for (const s of a.sources) {
    const v = await getSetting<Saved | null>(db, `alerts:${s.key}`, null);
    const mine = v?.region === a.id ? v : null;
    sources.push({ key: s.key, name: s.name, at: mine?.at ?? 0, failed: !!mine?.failed });
    for (const x of mine?.alerts ?? []) {
      if (x.expires && x.expires < Date.now()) continue;
      const mark = touch(x, place, spots);
      const same = `${x.source}|${x.title}|${x.text}`;
      const old = merged.get(same);
      merged.set(same, old ? { ...old, ...together(old, mark) } : { ...x, ...mark });
    }
  }
  return { sources, region: a.name, ready: true, alerts: [...merged.values()].sort(byConcern) };
}
export const useAlerts = () => useQuery(load, NONE);

/** Looks again when the app opens, and every ten minutes while it stays open. */
export function AlertsBridge() {
  const db = useSQLiteContext();
  const region = useQuery((d) => getSetting<string | null>(d, 'region', null), null);
  useEffect(() => {
    if (!region) return;
    const run = () => void (AppState.currentState === 'active' && checkAlerts(db));
    const first = setTimeout(run, 1500); // once the connection state is known
    const timer = setInterval(run, 10 * 60_000);
    const sub = AppState.addEventListener('change', run);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      sub.remove();
    };
  }, [db, region]);
  return null;
}
