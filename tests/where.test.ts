// Where someone is compared with home, and the wildfire steps for each.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLANS } from '../src/content/plans.ts';
import { TREE } from '../src/content/tree.ts';
import { VERSIONS, versionAt } from '../src/content/where.ts';
import { whereAmI } from '../src/lib/core/where.ts';

const home = { lat: 49.5, lon: -117.3 };
const north = (m: number) => ({ lat: 49.5 + m / 111_195, lon: -117.3 });

test('close, away and at home go by distance', () => {
  assert.equal(whereAmI(north(100), 20, [home]), 'home');
  assert.equal(whereAmI(north(400), 20, [home]), 'close');
  assert.equal(whereAmI(north(2500), 20, [home]), 'away');
  assert.equal(whereAmI(north(2500), 20, [home, north(2600)]), 'home', 'the nearest of two homes');
});
test('it does not guess when it cannot tell', () => {
  assert.equal(whereAmI(null, null, [home]), null);
  assert.equal(whereAmI(home, 20, []), null, 'no home saved');
  assert.equal(whereAmI(home, null, [home]), null);
  // Approximate location: 5 km off can be home, close or away. Far enough off, it is away whatever the error.
  assert.equal(whereAmI(home, 5000, [home]), null);
  assert.equal(whereAmI(north(6000), 5000, [home]), null);
  assert.equal(whereAmI(north(30_000), 5000, [home]), 'away');
  // Indoors.
  assert.equal(whereAmI(north(60), 120, [home]), 'home');
});
test('at home, or not known, the steps are the ones everyone has', () => {
  for (const id of Object.keys(VERSIONS)) for (const w of ['home', null] as const) assert.equal(versionAt(id, w), null);
  assert.equal(versionAt('flood', 'away'), null);
});
test('every version tells someone in danger to leave, and never sends anyone home under an Order', () => {
  const text = (id: string, w: 'close' | 'away' | 'road') => VERSIONS[id][w].steps.map((s) => s.text).join(' ');
  for (const w of ['close', 'away', 'road'] as const) {
    assert.match(text('order', w), /do not (go home|go back|turn back)/i);
    assert.match(text('plan:wildfire.here', w), /^(Get away|Is it close to you\? Move away|Turn away)/);
    for (const id of Object.keys(VERSIONS)) assert.doesNotMatch(text(id, w), /\byou are safe\b|road is open\./i);
  }
  for (const w of ['close', 'away'] as const) assert.match(text('ready', w), /only if there is no Order/i);
});
test('a job that cannot be changed is only left out where the steps say it another way', () => {
  for (const [id, places] of Object.entries(VERSIONS)) for (const v of Object.values(places)) {
    const n = TREE[id];
    assert.ok(n.kind === 'action' && n.moment);
    const jobs = PLANS.find((p) => p.id === n.moment!.plan)!.sides[0].moments.find((m) => m.id === n.moment!.id)!.home.jobs;
    assert.deepEqual(jobs.filter((j) => j.fixed && v.drop.includes(j.key) && j.key !== 'outnow'), []);
  }
});
