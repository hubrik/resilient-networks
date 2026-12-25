// Official alerts against where someone is, and the places they saved.
import assert from 'node:assert/strict';
import test from 'node:test';
import { byConcern, coversWhat, reaches, toEdge, together, touch, type Alert, type Ring, type Spot, type Touch } from '../src/lib/core/alerts.ts';
import { mayShare } from '../src/lib/core/places.ts';
import { sameSpot } from '../src/lib/core/relevance.ts';

const square: Ring = [[-117.4, 49.4], [-117.2, 49.4], [-117.2, 49.6], [-117.4, 49.6], [-117.4, 49.4]];
const alert = (o: Partial<Alert> = {}): Alert => ({ id: 'evac:1:Order', source: 'BC evacuation orders and alerts', level: 'order', title: 'Evacuation Order: Creek', agency: 'RDCK', text: '', at: 1, expires: null, area: [square], ...o });
const inside = { lat: 49.5, lon: -117.3 };
const away = { lat: 50.5, lon: -119 };
const M = 1 / 111_195; // a metre, in degrees of latitude
const home: Spot = { id: 'h', name: 'Home', mine: true, ...inside };
const school: Spot = { id: 's', name: 'Elm School', mine: false, ...inside };
const none: Touch = { here: null, places: [] };

test('the distance to an edge is in metres, whichever way the edge runs', () => {
  assert.ok(Math.abs(toEdge([square], { lat: 49.6 + 300 * M, lon: -117.3 }) - 300) < 2);
  const east = 300 * M / Math.cos((49.5 * Math.PI) / 180);
  assert.ok(Math.abs(toEdge([square], { lat: 49.5, lon: -117.2 + east }) - 300) < 2);
  // Past a corner, and a point given twice in a row.
  assert.ok(Math.abs(toEdge([[square[0], square[0], ...square.slice(1)]], { lat: 49.6 + 300 * M, lon: -117.2 + 400 * M / Math.cos((49.6 * Math.PI) / 180) }) - 500) < 3);
  assert.equal(toEdge([], inside), Infinity);
});
test('just outside an Order counts, but not just outside an Alert or the weather', () => {
  const near = { lat: 49.6 + 450 * M, lon: -117.3 };
  assert.equal(reaches(alert(), inside), 'in');
  assert.equal(reaches(alert(), near), 'edge');
  assert.equal(reaches(alert(), { lat: 49.6 + 550 * M, lon: -117.3 }), null);
  assert.equal(reaches(alert({ level: 'alert' }), near), null);
});
test('an Order at home shows when the person is away, or when the phone does not know where they are', () => {
  for (const here of [away, null]) {
    const x = touch(alert(), here, [home]);
    assert.equal(x.here, null);
    assert.equal(coversWhat({ ...alert(), ...x }), 'An Evacuation Order covers your home');
  }
  assert.equal(coversWhat({ ...alert(), ...touch(alert(), away, [{ ...home, ...away }]) }), null);
});
test('it names every place once, and says which are only near', () => {
  const near = { ...home, lat: 49.6 + 200 * M };
  const says = (here: typeof inside | null, spots: Spot[], secret = false, a = alert()) => coversWhat({ ...a, ...touch(a, here, spots) }, secret);
  assert.equal(says(inside, [home, { ...home, id: 'h2' }, school]), 'An Evacuation Order covers where you are, your home and “Elm School”');
  assert.equal(says(inside, [near]), 'An Evacuation Order covers where you are, and is at or very near your home');
  assert.equal(says(null, [school], true), 'An Evacuation Order covers a place you saved');
  assert.equal(says(null, [home], false, alert({ id: 'evac:1:Alert', level: 'alert' })), 'An Evacuation Alert covers your home');
  assert.equal(says(null, [home], false, alert({ id: 'wx:SFW:1', level: 'alert' })), 'An official alert covers your home');
});
test('one alert listed for two areas keeps every place it covers, and the closer reach', () => {
  const p = (id: string, reach: 'in' | 'edge') => ({ id, name: id, mine: false, reach });
  assert.deepEqual(together({ here: 'edge', places: [p('a', 'edge')] }, { here: null, places: [p('a', 'in'), p('b', 'edge')] }), { here: 'edge', places: [p('a', 'in'), p('b', 'edge')] });
  assert.deepEqual(together(none, { here: 'in', places: [] }), { here: 'in', places: [] });
});
test('an Order at home comes before a weather warning here, and both before an Order somewhere else', () => {
  const list = [
    { ...alert({ id: 'evac:far', at: 9 }), ...none },
    { ...alert({ id: 'wx:here', level: 'alert' }), here: 'in' as const, places: [] },
    { ...alert({ id: 'evac:home' }), ...touch(alert(), away, [home]) },
    { ...alert({ id: 'evac:here' }), here: 'in' as const, places: [] },
  ];
  assert.deepEqual(list.sort(byConcern).map((a) => a.id), ['evac:here', 'evac:home', 'wx:here', 'evac:far']);
});
test('a home or a school can be shared with a family, and with no larger group', () => {
  for (const type of ['home', 'work', 'school', 'care']) {
    assert.equal(mayShare(type, 'Family'), true);
    for (const kind of ['Extended family', 'Neighbourhood', 'Friends', 'City or region', '']) assert.equal(mayShare(type, kind), false, `${type} ${kind}`);
  }
  assert.equal(mayShare('meet', 'Neighbourhood'), true);
});
test('a home beside the meeting place is not the meeting place', () => {
  const at = { group_id: 'g', what: 'Home', ...inside };
  assert.equal(sameSpot({ ...at, id: 'a', type: 'home' }, { ...at, id: 'b', type: 'meet' }), false);
});
