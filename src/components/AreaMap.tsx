// The drawn map of the area, from files on this phone, with the person's places on it.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useMemo, type Ref } from 'react';
import { Platform, StyleSheet, View, useColorScheme } from 'react-native';
import { getPlaces, useQuery } from '../db';
import { valid, type Point } from '../lib/core/geo.ts';
import { mapStyle, type MapPack, type MapPlace } from '../lib/core/mapstyle.ts';
import { getMapPacks } from '../lib/maps';
import { useRegion } from '../lib/region';
import { P } from './ui';

// The map library is native code, missing from Expo Go and the web.
export type MapLib = typeof import('@maplibre/maplibre-react-native');
export type MapRef = import('@maplibre/maplibre-react-native').MapRef;
export type CameraRef = import('@maplibre/maplibre-react-native').CameraRef;
let lib: MapLib | null | undefined;
export function loadMap(): MapLib | null {
  if (lib !== undefined) return lib;
  lib = null;
  if (Platform.OS === 'web' || Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return lib;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    lib = require('@maplibre/maplibre-react-native') as MapLib;
  } catch {
    lib = null;
  }
  return lib;
}

async function allPlaces(db: Parameters<typeof getPlaces>[0]): Promise<MapPlace[]> {
  return (await getPlaces(db)).filter((i) => valid(i.data)).map((i) => ({ id: i.id, name: i.data.what, type: i.data.type ?? 'meet', lat: i.data.lat!, lon: i.data.lon! }));
}

/** The map to show: the one chosen, or the one for this region, or any. Null when there is none on this phone. */
export function usePack(id?: string | null): MapPack | null {
  const packs = useQuery(getMapPacks, []);
  const region = useRegion();
  return packs.find((p) => p.id === id) ?? packs.find((p) => p.id === region.id) ?? packs[0] ?? null;
}

/** Whether a downloaded map covers this point. */
export const covers = (pack: MapPack, p: Point) => p.lon > pack.bbox[0] && p.lat > pack.bbox[1] && p.lon < pack.bbox[2] && p.lat < pack.bbox[3];

/** Close in on these points, with some room around them: at least `room` degrees. */
export function around(points: Point[], room = 0.008): [number, number, number, number] | null {
  if (!points.length) return null;
  const lat = points.map((p) => p.lat);
  const lon = points.map((p) => p.lon);
  const pad = Math.max(room, (Math.max(...lat) - Math.min(...lat)) * 0.2, (Math.max(...lon) - Math.min(...lon)) * 0.2);
  return [Math.min(...lon) - pad, Math.min(...lat) - pad, Math.max(...lon) + pad, Math.max(...lat) + pad];
}

/** `still` is a picture that does not move, so that a page can scroll past it. */
export function AreaMap({ Lib, pack, still, view, mapRef, cameraRef }: {
  Lib: MapLib; pack: MapPack; still?: boolean; view?: [number, number, number, number] | null; mapRef?: Ref<MapRef>; cameraRef?: Ref<CameraRef>;
}) {
  const dark = useColorScheme() === 'dark';
  const places = useQuery(allPlaces, []);
  const style = useMemo(() => mapStyle(pack, places, dark), [pack, places, dark]);
  return (
    <View style={StyleSheet.absoluteFill} accessibilityLabel={`Map of ${pack.name}`}>
      <Lib.Map ref={mapRef} style={{ flex: 1 }} mapStyle={style as never} attribution={!still} logo={false} compass={!still} dragPan={!still} touchZoom={!still} doubleTapZoom={!still} doubleTapHoldZoom={!still} touchRotate={!still} touchPitch={false}>
        <Lib.Camera ref={cameraRef} initialViewState={{ bounds: view ?? pack.bbox }} minZoom={6} maxZoom={17} maxBounds={pack.bbox} />
        <Lib.UserLocation heading />
      </Lib.Map>
    </View>
  );
}

export const Credit = ({ pack }: { pack: MapPack }) => <P mute size={12}>Map data © OpenStreetMap contributors. {pack.name}, {pack.date}.</P>;
