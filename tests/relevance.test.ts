// Who a place matters to, and which parts of their plans use it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLANS, roleOf } from '../src/content/plans.ts';
import { basics, ourJobs, ourRoles, rolesAt, sidesFor, type Changes, type Whose } from '../src/lib/core/plans.ts';
import { about, inPlans, names, sameSpot, usedBy, type PlanPart, type Spot } from '../src/lib/core/relevance.ts';

const street: Whose = { id: 'street', name: 'Street', side: 'hood', mine: false };
const home: Whose = { id: '', name: 'My home', side: 'home', mine: true };
const hall: Spot = { id: 'p1', group_id: 'street', group: 'Street', type: 'meet', what: 'Common House', lat: 49.5, lon: -117.3 };
const own = (o: Partial<Spot>): Spot => ({ id: 'p2', group_id: '', type: 'meet', what: 'Mailboxes', lat: 49.5, lon: -117.3, ...o });
const owner = (w: Whose, places: Spot[], plan: Record<string, unknown> = {}) => ({ ...w, basics: basics(w, { answers: { plan }, places: places.filter((p) => p.group_id === w.id), rows: {} }) });
/** Every moment of every plan, with what was changed in the wildfire plan. */
const parts = (w: Whose, wildfire: Changes = {}): PlanPart[] => PLANS.flatMap((p) => sidesFor(p.sides, w.side).flatMap((s) => {
  const c = p.id === 'wildfire' ? wildfire : {};
  const roles = w.side === 'hood' ? ourRoles(s, roleOf, c, {}).shown : [];
  return s.moments.map((m) => ({ plan: p.id, moment: m.id, jobs: ourJobs(m.id, m[w.side as 'home' | 'hood'], c, {}).shown, roles: rolesAt(m, roles) }));
}));
const at = (x: ReturnType<typeof inPlans>) => x.map((u) => `${u.plan}.${u.moment}`);

test('a neighbourhood’s meeting place is in its own plans, and in the plan for home', () => {
  const uses = usedBy(hall, [hall], [owner(home, []), owner(street, [hall])]);
  assert.deepEqual(uses.map((u) => [u.name, u.types]), [['Street', ['meet']]]);
  const theirs = inPlans(hall, street, uses, ['street'], parts(street));
  assert.ok(at(theirs).includes('wildfire.here') && at(theirs).includes('cyber.day'));
  assert.deepEqual(theirs.find((u) => u.moment === 'here')!.roles, ['Sweepers', 'First aid']);
  // Home goes there when the fire is close. Its other jobs are about a meeting place of its own.
  assert.deepEqual(at(inPlans(hall, home, uses, ['street'], parts(home))), ['wildfire.here']);
});
test('a home’s own meeting place is not taken for the neighbourhood’s', () => {
  const p = own({});
  const uses = usedBy(p, [p], [owner(home, [p])]);
  const found = at(inPlans(p, home, uses, [], parts(home)));
  assert.ok(found.includes('wildfire.alert') && !found.includes('wildfire.here'));
});
test('the same building saved by two groups counts for both', () => {
  const p = own({ type: 'shelter', what: 'Hall', lat: 49.5002 });
  const uses = usedBy(hall, [hall, p], [owner(home, [p]), owner(street, [hall])]);
  assert.deepEqual(uses.map((u) => [u.name, u.types, u.called]), [['Street', ['meet'], undefined], ['My home', ['shelter'], 'Hall']]);
  assert.equal(sameSpot(hall, own({ lat: 49.502 })), false);
  assert.equal(sameSpot(hall, own({ lat: 49.502, what: 'the common house' })), true);
  assert.equal(sameSpot(hall, own({ lat: 49.6, what: 'Common House' })), false);
});
test('someone in a family still sees what they saved for themselves', () => {
  const p = own({ type: 'hazard', what: 'Common House' });
  assert.deepEqual(usedBy(hall, [hall, p], [owner({ ...home, id: 'us', name: 'Us' }, []), owner(street, [hall])]).map((u) => [u.id, u.name, u.saved]), [['street', 'Street', ['meet']], ['', 'You', ['hazard']]]);
});
test('a danger or a tap beside the meeting place is another place', () => {
  const beside = [own({ type: 'hazard', what: 'Steep bank' }), { ...hall, id: 'p4', type: 'water', what: 'Tap' }];
  assert.deepEqual(usedBy(hall, [hall, ...beside], [owner(home, [beside[0]]), owner(street, [hall, beside[1]])]).map((u) => [u.name, u.saved]), [['Street', ['meet']]]);
});
test('a place that a home’s plan names in words counts for that home', () => {
  const uses = usedBy(hall, [hall], [owner(home, [], { meetFar: 'The common house, by the door' }), owner(street, [hall])]);
  assert.deepEqual(uses[1], { id: '', name: 'My home', types: ['far'], saved: [], titles: ['If we cannot stay near home'] });
  const found = at(inPlans(hall, home, uses, ['street'], parts(home)));
  assert.ok(found.includes('wildfire.alert') && found.includes('cyber.days'));
  // Waiting for a lost child is done at the spot near home.
  assert.ok(!found.includes('child.first'));
  // Two places with one name, far apart: each is only itself.
  const twin = { ...hall, id: 'p3', group_id: 'other', group: 'Other', lat: 50 };
  assert.deepEqual(usedBy(hall, [hall, twin], [owner(street, [hall]), owner({ ...street, id: 'other', name: 'Other' }, [twin])]).map((u) => u.name), ['Street']);
});
test('a job or role people wrote themselves counts when it names the place', () => {
  const water: Spot = { ...hall, type: 'water', what: 'Creek pump' };
  const uses = usedBy(water, [water], [owner(street, [water])]);
  assert.deepEqual(inPlans(water, street, uses, ['street'], parts(street)), []);
  const mine = parts(street, { 'role.pump': { title: 'Pump', steps: ['Start it.'], gear: 'Hose, at the creek pump', at: ['smoke'] }, 'here.wet': { text: 'Wet the roofs from the Creek Pump.' } });
  assert.deepEqual(inPlans(water, street, uses, ['street'], mine), [
    { plan: 'wildfire', moment: 'here', jobs: ['Wet the roofs from the Creek Pump.'], roles: [] },
    { plan: 'wildfire', moment: 'smoke', jobs: [], roles: ['Pump'] },
  ]);
});
test('a danger that another group saved does not hide the plans that still use the place', () => {
  const danger = own({ type: 'hazard', what: 'Common House' });
  const uses = usedBy(hall, [hall, danger], [owner(home, [danger]), owner(street, [hall])]);
  assert.deepEqual(uses.map((u) => u.saved), [['meet'], ['hazard']]);
  assert.ok(at(inPlans(hall, street, uses, ['street'], parts(street))).includes('wildfire.here'));
  assert.deepEqual(inPlans(danger, street, usedBy(danger, [danger], [owner(home, [danger])]), ['street'], parts(street)), []);
});
test('a one-word name has to be written as a name', () => {
  assert.ok(names('Meet in the Park.', 'Park'));
  assert.ok(names('park, then the hall', 'Park'));
  assert.ok(!names('Ask people to park clear of the road.', 'Park'));
  assert.ok(!names('Anything', ' '));
});
test('every starter job that opens the places is about a kind of place', () => {
  for (const p of PLANS) for (const m of p.sides.flatMap((s) => s.moments)) for (const j of [...m.home.jobs, ...m.hood.jobs]) {
    if (j.go && 'href' in j.go && j.go.href === '/places') assert.ok(about(j.text).length, `${p.id}.${m.id}.${j.key}`);
  }
});
