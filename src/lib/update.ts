// Finds out about a new version of the app. The server is only asked what the
// newest one is; the comparison happens here, so it never learns which version
// this phone has.
import * as Application from 'expo-application';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { useOnline } from '../components/ui';
import { getSetting, setSetting, useQuery } from '../db';
import { refreshed } from '../db/bus';
import { CHECK_EVERY, LATER, isPutOff, newer, readRelease, type Later, type Release } from './core/update.ts';
import { supabase } from './sync';

const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const installed = inExpoGo ? null : Number(Application.nativeBuildVersion) || null;
/** For Settings, and to read out to someone who is helping. */
export const VERSION = installed ? `${Application.nativeApplicationVersion} (${installed})` : null;

const save = (db: SQLiteDatabase, key: string, v: unknown) => db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(v));

async function check(db: SQLiteDatabase) {
  if (!installed || !supabase) return;
  const since = Date.now() - (await getSetting(db, 'releaseChecked', 0));
  if (since >= 0 && since < CHECK_EVERY) return;
  const { data, error } = await supabase.from('app_releases').select('build, url, note').eq('platform', Platform.OS).maybeSingle();
  if (error) return;
  await save(db, 'release', readRelease(data));
  await save(db, 'releaseChecked', Date.now());
  refreshed();
}

/** Looks when the app opens, comes back to the front or gets a connection, at most every six hours. */
export function UpdateBridge() {
  const db = useSQLiteContext();
  const online = useOnline();
  useEffect(() => {
    if (!online) return;
    const run = () => void (AppState.currentState === 'active' && check(db).catch(() => {}));
    const first = setTimeout(run, 3000); // official alerts go first
    const sub = AppState.addEventListener('change', run);
    return () => {
      clearTimeout(first);
      sub.remove();
    };
  }, [db, online]);
  return null;
}

/** The newer version, if there is one. `putOff` is true after "Not now". */
export const useUpdate = () => useQuery(async (db): Promise<{ release: Release; putOff: boolean } | null> => {
  const release = newer(await getSetting<Release | null>(db, 'release', null), installed);
  return release && { release, putOff: isPutOff(release, await getSetting<Later | null>(db, 'releaseLater', null), Date.now()) };
}, null);

export const putOffUpdate = (db: SQLiteDatabase, r: Release) => setSetting(db, 'releaseLater', { build: r.build, until: Date.now() + LATER } satisfies Later);

/** Opens the store. False when the phone could not. */
export const openUpdate = (r: Release) => Linking.openURL(r.url).then(() => true, () => false);
