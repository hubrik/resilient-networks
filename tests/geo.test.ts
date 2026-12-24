// Distances and directions with no map (src/lib/core/geo.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { bearing, direction, distance, howFar, movedBy, parsePoint } from '../src/lib/core/geo.ts';

const nelson = { lat: 49.4928, lon: -117.2948 };
const castlegar = { lat: 49.3237, lon: -117.6593 };

test('distance and direction between two towns', () => {
  const d = distance(nelson, castlegar);
  assert.ok(d > 31_000 && d < 33_000, String(d));
  assert.equal(direction(bearing(nelson, castlegar)), 'south-west');
  assert.equal(direction(bearing(castlegar, nelson)), 'north-east');
  assert.equal(distance(nelson, nelson), 0);
});

test('distances read the way people say them', () => {
  assert.equal(howFar(20), 'here');
  assert.equal(howFar(347), '350 m');
  assert.equal(howFar(2450), '2.5 km');
  assert.equal(howFar(31_600), '32 km');
  assert.equal(direction(359), 'north');
  assert.equal(direction(-90), 'west');
});

test('a moved place says how far it went, down to a metre', () => {
  assert.equal(movedBy(nelson, nelson), null);
  assert.equal(movedBy(nelson, { ...nelson, lat: nelson.lat + 0.000003 }), null);
  assert.equal(movedBy(nelson, { ...nelson, lat: nelson.lat + 0.0001 }), '11 m north');
  assert.equal(movedBy(nelson, castlegar), '32 km south-west');
});

test('coordinates are read from what people paste', () => {
  assert.deepEqual(parsePoint('49.4928, -117.2948'), nelson);
  assert.deepEqual(parsePoint('49.4928 -117.2948'), nelson);
  assert.deepEqual(parsePoint('49.4928 N 117.2948 W'), nelson);
  assert.deepEqual(parsePoint('https://www.google.com/maps/place/x/@49.4928,-117.2948,15z'), nelson);
  assert.deepEqual(parsePoint('https://maps.apple.com/?ll=49.4928,-117.2948'), nelson);
  assert.equal(parsePoint('95, 10'), null);
  assert.equal(parsePoint('the hall'), null);
});
