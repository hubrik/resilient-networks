// The offline map's style (src/lib/core/mapstyle.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { locatePacks, mapStyle, packFiles, readManifest } from '../src/lib/core/mapstyle.ts';

const manifest = {
  v: 1,
  maps: [{ id: 'ca-bc-rdck', name: 'Kootenays', file: 'ca-bc-rdck-20261221.pmtiles', bytes: 1000, bbox: [-118.4, 49, -116, 50.95], date: '2026-12-21', maxzoom: 14 }],
  fonts: ['Noto Sans Regular', 'Noto Sans Medium', 'Noto Sans Italic'],
  ranges: ['0-255', '256-511'],
};

test('the map draws from files on the phone only, with every font it uses', () => {
  const m = readManifest(manifest)!;
  const pack = { ...m.maps[0], dir: 'file:///data/maps/ca-bc-rdck/', fonts: m.fonts, ranges: m.ranges };
  const style = mapStyle(pack, [{ id: 'p', name: 'Hall', type: 'meet', lat: 49.49, lon: -117.29 }]);
  const urls = JSON.stringify([style.glyphs, style.sources.protomaps.url]);
  assert.ok(!/https?:/.test(urls), urls);
  assert.equal(style.sources.protomaps.url, 'pmtiles://file:///data/maps/ca-bc-rdck/ca-bc-rdck-20261221.pmtiles');
  // Other scripts have their own fonts; this area's labels are in the Latin alphabet.
  const fonts = new Set(JSON.stringify(style.layers).match(/Noto Sans (Regular|Medium|Italic)/g));
  assert.deepEqual([...fonts].sort(), [...m.fonts].sort());
  assert.deepEqual(style.sources.places.data.features[0].geometry.coordinates, [-117.29, 49.49]);
  assert.equal(packFiles(pack).length, 1 + 3 * 2);
});

test('a map is still found after the phone moves the app to a new folder', () => {
  const m = readManifest(manifest)!;
  // As older versions saved it, with the path the app had when the map was downloaded.
  const saved = [{ ...m.maps[0], dir: 'file:///Application/OLD/Documents/maps/ca-bc-rdck/', fonts: m.fonts, ranges: m.ranges }];
  const [pack] = locatePacks(saved, (id) => `file:///Application/NEW/Documents/maps/${id}/`);
  const style = mapStyle(pack, []);
  assert.equal(style.glyphs, 'file:///Application/NEW/Documents/maps/ca-bc-rdck/fonts/{fontstack}/{range}.pbf');
  assert.equal(style.sources.protomaps.url, 'pmtiles://file:///Application/NEW/Documents/maps/ca-bc-rdck/ca-bc-rdck-20261221.pmtiles');
});

test('a broken or tampered list of maps is refused', () => {
  assert.equal(readManifest(null), null);
  assert.equal(readManifest({ ...manifest, maps: [{ ...manifest.maps[0], file: '../../db.sqlite' }] }), null);
  assert.equal(readManifest({ ...manifest, fonts: ['../x'] }), null);
  assert.equal(readManifest({ ...manifest, ranges: ['a-b'] }), null);
});
