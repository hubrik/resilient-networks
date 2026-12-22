// The map's look, built on the phone from files already on the phone, so it
// draws with no connection. Plain code, tested in Node.
import { layers, namedFlavor } from '@protomaps/basemaps';
import type { Point } from './geo.ts';

/** What the server lists in maps/index.json. */
export type MapManifest = {
  v: 1;
  maps: { id: string; name: string; file: string; bytes: number; bbox: [number, number, number, number]; date: string; maxzoom: number }[];
  fonts: string[];
  ranges: string[];
};
/** A downloaded map, as saved in the phone's settings. */
export type SavedPack = MapManifest['maps'][number] & { fonts: string[]; ranges: string[] };
/** A downloaded map and the folder it is in right now. */
export type MapPack = SavedPack & { dir: string };

/**
 * Saved maps with the folder each is in now. The folder is worked out every
 * time and never read from what was saved: an iPhone moves the app's files to
 * a new path whenever the app is installed again or updated.
 */
export const locatePacks = (saved: SavedPack[], folder: (id: string) => string): MapPack[] => saved.map((p) => ({ ...p, dir: folder(p.id) }));

export type MapPlace = Point & { id: string; name: string; type: string };

const COLORS: Record<string, string> = { meet: '#1d6fb8', shelter: '#2e7d32', water: '#0288d1', route: '#6d4c41', hazard: '#c62828' };

export function readManifest(x: unknown): MapManifest | null {
  const m = x as MapManifest;
  if (!m || m.v !== 1 || !Array.isArray(m.maps) || !Array.isArray(m.fonts) || !Array.isArray(m.ranges)) return null;
  const safe = (s: unknown) => typeof s === 'string' && /^[\w .-]{1,80}$/.test(s) && !s.includes('..');
  const maps = m.maps.filter((p) => safe(p.id) && safe(p.file) && p.file.endsWith('.pmtiles') && Array.isArray(p.bbox) && p.bbox.length === 4 && p.bbox.every(Number.isFinite) && p.bytes > 0);
  if (!maps.length || !m.fonts.every(safe) || !m.ranges.every((r) => /^\d+-\d+$/.test(r))) return null;
  return { v: 1, maps, fonts: m.fonts, ranges: m.ranges };
}

/** A MapLibre style that reads tiles and letters from `dir` on the phone, with the person's places on top. */
export function mapStyle(pack: MapPack, places: MapPlace[], dark = false) {
  const dir = pack.dir.replace(/\/$/, '');
  return {
    version: 8 as const,
    glyphs: `${dir}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      protomaps: { type: 'vector' as const, url: `pmtiles://${dir}/${pack.file}`, attribution: '© OpenStreetMap contributors' },
      places: {
        type: 'geojson' as const,
        data: {
          type: 'FeatureCollection' as const,
          features: places.map((p) => ({
            type: 'Feature' as const,
            id: p.id,
            properties: { name: p.name, color: COLORS[p.type] ?? '#444444' },
            geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
          })),
        },
      },
    },
    layers: [
      ...layers('protomaps', namedFlavor(dark ? 'dark' : 'light'), { lang: 'en' }),
      { id: 'places-dot', type: 'circle' as const, source: 'places', paint: { 'circle-radius': 9, 'circle-color': ['get', 'color'], 'circle-stroke-width': 3, 'circle-stroke-color': '#ffffff' } },
      {
        id: 'places-name', type: 'symbol' as const, source: 'places',
        layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Medium'], 'text-size': 14, 'text-offset': [0, 1.3], 'text-anchor': 'top' as const },
        paint: { 'text-color': '#111111', 'text-halo-color': '#ffffff', 'text-halo-width': 2 },
      },
    ],
  };
}

/** Every file a map needs, as paths under its folder. */
export const packFiles = (pack: Pick<MapPack, 'file' | 'fonts' | 'ranges'>) => [
  pack.file,
  ...pack.fonts.flatMap((f) => pack.ranges.map((r) => `fonts/${f}/${r}.pbf`)),
];
