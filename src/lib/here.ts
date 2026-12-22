import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import type { Point } from './core/geo.ts';
import { allowLocation } from './whereabouts';

/** Where the phone is and which way it faces. Starts only once location is allowed. */
function useWatch(on: boolean) {
  const [here, setHere] = useState<Point | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const subs: Location.LocationSubscription[] = [];
    void Location.getLastKnownPositionAsync().then((p) => live && p && setHere({ lat: p.coords.latitude, lon: p.coords.longitude })).catch(() => {});
    void Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 20 }, (p) => setHere({ lat: p.coords.latitude, lon: p.coords.longitude }))
      .then((s) => (live ? subs.push(s) : s.remove()))
      .catch(() => {});
    void Location.watchHeadingAsync((h) => setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading))
      .then((s) => (live ? subs.push(s) : s.remove()))
      .catch(() => {});
    return () => {
      live = false;
      subs.forEach((s) => s.remove());
    };
  }, [on]);
  return { here, heading };
}

/** The same, with whether location is allowed (null until known) and a way to ask for it. */
export function useHere() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    void Location.getForegroundPermissionsAsync().then((p) => setAllowed(p.granted)).catch(() => setAllowed(false));
  }, []);
  return { ...useWatch(!!allowed), allowed, ask: async () => setAllowed(await allowLocation()) };
}
