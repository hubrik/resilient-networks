// Sharing where you are: only while Emergency or a timed check-in is open,
// only with groups where it was turned on, and taken back when it ends.
import * as Location from 'expo-location';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect } from 'react';
import { Linking, Platform } from 'react-native';
import { getSetting, useQuery } from '../db';
import { refreshed } from '../db/bus';
import type { MyTimer } from './core/engine.ts';
import { useEngine } from './sync';

let open = 0;
/** Use on the Emergency and evacuation screens. Not for practice. */
export function useEmergencyOpen(on: boolean) {
  useEffect(() => {
    if (!on) return;
    open++;
    refreshed();
    return () => {
      open--;
      refreshed();
    };
  }, [on]);
}

export type Sharing = { groups: number; active: boolean };
export const useLocationSharing = () => useQuery<Sharing>(async (d) => {
  const n = (await d.getFirstAsync<{ n: number }>("SELECT count(*) AS n FROM groups WHERE share_location > 0 AND state = 'active'"))!.n;
  const l = await getSetting<{ lat: number | null } | null>(d, 'location', null);
  return { groups: n, active: n > 0 && !!l && l.lat !== null };
}, { groups: 0, active: false });

/** Asks for permission. Needed before a group can be given a location. */
export const allowLocation = async () => (await Location.requestForegroundPermissionsAsync().catch(() => null))?.granted ?? false;

export function WhereaboutsBridge() {
  const db = useSQLiteContext();
  const engine = useEngine();
  const on = useQuery(async (d) => {
    const timer = await getSetting<MyTimer | null>(d, 'timer', null);
    const wanted = open > 0 || (!!timer && !timer.done && timer.due > Date.now() - 12 * 3600_000);
    return wanted && !!(await d.getFirstAsync("SELECT id FROM groups WHERE share_location > 0 AND state = 'active'"));
  }, null as boolean | null);
  useEffect(() => {
    if (!engine || on === null) return;
    if (!on) return void engine.setLocation(null);
    let live = true;
    let sub: Location.LocationSubscription | null = null;
    const send = (p: Location.LocationObject | null) => {
      if (live && p) void engine.setLocation({ lat: p.coords.latitude, lon: p.coords.longitude });
    };
    void (async () => {
      if (!(await Location.getForegroundPermissionsAsync()).granted) return;
      send(await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }));
      const s = await Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 100, timeInterval: 60_000 }, send);
      if (live) sub = s;
      else s.remove();
    })().catch(() => {});
    return () => {
      live = false;
      sub?.remove();
    };
  }, [on, engine, db]);
  return null;
}

export const openMap = (lat: number, lon: number, name: string) =>
  Linking.openURL(Platform.OS === 'ios' ? `https://maps.apple.com/?ll=${lat},${lon}&q=${encodeURIComponent(name)}` : `geo:${lat},${lon}?q=${lat},${lon}(${encodeURIComponent(name)})`).catch(() => {});
