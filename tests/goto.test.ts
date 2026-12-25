// The one place to go: which it is, and why others are not.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Ring } from '../src/lib/core/alerts.ts';
import { gatherAt, meetsOf, whereTo, type Known, type SavedPlace } from '../src/lib/core/goto.ts';

const area: Ring = [[-117.4, 49.4], [-117.2, 49.4], [-117.2, 49.6], [-117.4, 49.6], [-117.4, 49.4]];
const order = { area: [area], level: 'order' as const };
const home = { lat: 49.5, lon: -117.3 };
const place = (o: Partial<SavedPlace>): SavedPlace => ({ id: String(o.what), group_id: '', type: 'meet', what: 'Mailboxes', lat: 49.501, lon: -117.3, ...o });
const library = place({ what: 'City Library', lat: 49.9, lon: -117.3 });
const known = (o: Partial<Known> = {}): Known => ({ orders: [], homes: [home], places: [], near: ['Mailboxes'], far: ['City Library'], family: '', here: null, ...o });
const name = (plan: string, leaving: boolean, o?: Partial<Known>) => whereTo(plan, leaving, known(o)).name;

test('near home first, and farther away when leaving the area', () => {
  assert.equal(name('quake', false), 'Mailboxes');
  assert.equal(name('wildfire', true), 'City Library');
  assert.equal(name('quake', false, { near: [] }), 'City Library');
});
test('leaving never sends anyone to a place near home', () => {
  const d = whereTo('wildfire', true, known({ far: [] }));
  assert.equal(d.name, null);
  assert.deepEqual(d.not, [{ name: 'Mailboxes', why: 'it is near your home' }]);
});
test('a place in an Order is passed over, also when it is only words', () => {
  assert.equal(name('quake', false, { orders: [order], places: [place({})] }), 'City Library');
  assert.equal(name('quake', false, { orders: [order] }), 'City Library');
  // On the map and outside it, though home is inside.
  assert.equal(name('quake', false, { orders: [order], places: [place({ lat: 49.7 })] }), 'Mailboxes');
  // The far one can be in an Order too. Then there is only the officials' route.
  const d = whereTo('wildfire', true, known({ orders: [order], places: [{ ...library, lat: 49.55 }] }));
  assert.equal(d.name, null);
  assert.match(d.not[0].why, /Evacuation Order/);
});
test('a place marked as a danger, or not suited to this, is passed over', () => {
  assert.equal(name('flood', false, { places: [place({ unfit: ['flood'] })] }), 'City Library');
  assert.equal(name('quake', false, { places: [place({ unfit: ['flood'] })] }), 'Mailboxes');
  assert.equal(name('quake', false, { places: [place({}), place({ id: 'x', type: 'hazard' })] }), 'City Library');
  // Another place of that name, far away, says nothing about this one.
  assert.equal(name('quake', false, { places: [place({}), place({ id: 'x', type: 'hazard', lat: 50 })] }), 'Mailboxes');
});
test('a shelter comes last, and the closest one first', () => {
  const places = [place({ type: 'shelter', what: 'Arena', lat: 50 }), place({ type: 'shelter', what: 'School', lat: 49.8 })];
  assert.equal(name('wildfire', true, { places }), 'City Library');
  assert.equal(name('wildfire', true, { places, far: [], here: home }), 'School');
  assert.equal(name('wildfire', true, { places: [places[0], { ...places[1], lat: 49.5 }], far: [], here: home, orders: [order] }), 'Arena');
});
test('two places with one name are not guessed between, but the family’s own comes first', () => {
  const far = place({ id: 'b', group_id: 'g', lat: 50.5 });
  assert.equal(whereTo('quake', false, known({ places: [place({ id: 'a', group_id: 'h' }), far] })).spot, null);
  assert.deepEqual(whereTo('quake', false, known({ places: [far, place({})] })).spot, { lat: 49.501, lon: -117.3 });
});
test('saved places stand in for words, and a far one is never the near one', () => {
  const places = [place({}), place({ what: 'City Library', far: true })];
  assert.deepEqual(meetsOf({ meet: '', meetFar: '' }, places), { near: ['Mailboxes'], far: ['City Library'] });
  assert.deepEqual(meetsOf({ meet: 'The gate', meetFar: '' }, places), { near: ['The gate'], far: ['City Library'] });
  assert.deepEqual(meetsOf({ meet: '', meetFar: 'Aunt May' }, places), { near: [], far: ['Aunt May'] });
});
test('neighbours gather at their own place, not at the one farther away or in an Order', () => {
  const places = [place({ group_id: 'g' }), place({ group_id: 'g', what: 'Hall', far: true }), place({ group_id: 'other', what: 'Gate' })];
  assert.deepEqual(gatherAt('g', 'wildfire', known({ places })), ['Mailboxes']);
  assert.deepEqual(gatherAt('g', 'wildfire', known({ places, orders: [order] })), []);
});
