// What people read out or text to 911 (src/lib/core/tell911.ts, src/content/callback.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { callbackFor } from '../src/content/callback.ts';
import { BUNDLED, chain } from '../src/content/regions.ts';
import { parsePoint } from '../src/lib/core/geo.ts';
import { sayPoint, textFor911, trust, type Fix } from '../src/lib/core/tell911.ts';

const now = 1_800_000_000_000;
const fix = (x: Partial<Fix> = {}): Fix => ({ lat: 49.4928, lon: -117.2948, accuracy: 12, at: now, ...x });

test('coordinates are said without a minus sign', () => {
  assert.deepEqual(sayPoint(fix()), ['49.49280 north', '117.29480 west']);
  assert.deepEqual(sayPoint({ lat: -33.9, lon: 151.2 }), ['33.90000 south', '151.20000 east']);
});

test('how far to trust it is never overstated', () => {
  assert.deepEqual(trust(fix(), now), { text: 'Right to within 15 metres.', poor: false });
  assert.equal(trust(fix({ accuracy: 2 }), now).text, 'Right to within 5 metres.');
  assert.deepEqual(trust(fix({ accuracy: 2400 }), now), { text: 'Right to within 3 km. Say a landmark or road too.', poor: true });
  assert.deepEqual(trust(fix({ at: now - 40 * 60_000 }), now), { text: 'Right to within 15 metres. Found 40 minutes ago, so you may have moved. Say a landmark or road too.', poor: true });
  assert.equal(trust(fix({ accuracy: null }), now).poor, true);
  // The phone's clock can run a little behind the satellites'.
  assert.equal(trust(fix({ at: now + 3000 }), now).poor, false);
});

test('the text for 911 has a place a map can read, and gaps for the rest', () => {
  const lines = textFor911(fix(), 'Ana', now).split('\n');
  assert.equal(lines[1], 'I am at 49.49280, -117.29480, within 15 metres.');
  assert.deepEqual(parsePoint(lines[1].slice(8, 28)), { lat: 49.4928, lon: -117.2948 });
  assert.equal(lines[2], 'My name: Ana');
  assert.match(textFor911(fix({ at: now - 10 * 60_000 }), '', now), /10 minutes ago/);
  assert.match(textFor911(null, '', now), /I am at: \n/);
});

test('the callback note is only for places known to have one', () => {
  const packs = Object.fromEntries(BUNDLED.map((p) => [p.id, p]));
  assert.match(callbackFor(chain('ca-bc-rdck', packs)) ?? '', /604/);
  assert.match(callbackFor(chain('ca-bc', packs)) ?? '', /604/);
  assert.equal(callbackFor(chain('world', packs)), null);
});
