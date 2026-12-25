import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import type { Point } from './core/geo.ts';
import { RECENT } from './core/where.ts';
import { allowLocation } from './whereabouts';

/** Where the phone is and which way it faces. Starts only once location is allowed. */
function useWatch(on: boolean, precise: boolean) {
  const [here, setHere] = useState<Point | null>(null);
  const [within, setWithin] = useState<number | null>(null);
  const [recent, setRecent] = useState(false);
  const [heading, setHeading] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const subs: Location.LocationSubscription[] = [];
    const got = (p: Location.LocationObject | null) => {
      if (!live || !p) return;
      setHere({ lat: p.coords.latitude, lon: p.coords.longitude });
      setWithin(p.coords.accuracy);
      setRecent(p.timestamp > Date.now() - RECENT);
    };
    // An old position is fine for "2 km north", but must not be saved as where a place is.
    void Location.getLastKnownPositionAsync(precise ? { maxAge: 10_000, requiredAccuracy: 30 } : {}).then(got).catch(() => {});
    // No distance is set for a precise one, so that it keeps getting better while the phone is held still.
    void Location.watchPositionAsync(precise ? { accuracy: Location.Accuracy.Highest } : { accuracy: Location.Accuracy.Balanced, distanceInterval: 20 }, got)
      .then((s) => (live ? subs.push(s) : s.remove()))
      .catch(() => {});
    void Location.watchHeadingAsync((h) => setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading))
      .then((s) => (live ? subs.push(s) : s.remove()))
      .catch(() => {});
    return () => {
      live = false;
      subs.forEach((s) => s.remove());
    };
  }, [on, precise]);
  return { here, within, heading, recent };
}

/**
 * The same, with whether location is allowed (null until known) and a way to ask for it. `precise` is for
 * saving where something is: it uses more battery. `within` is how many metres off the phone may be. `recent`
 * is false when all it has is an old position, which may be from somewhere else.
 */
export function useHere(precise = false) {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    void Location.getForegroundPermissionsAsync().then((p) => setAllowed(p.granted)).catch(() => setAllowed(false));
  }, []);
  return { ...useWatch(!!allowed, precise), allowed, ask: async () => setAllowed(await allowLocation()) };
}
