// Whose plans a person sees, what each one shows, and where its basics come from.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLANS, ROLES } from '../src/content/plans.ts';
import { basics, fits, jobsFor, sidesFor, whose } from '../src/lib/core/plans.ts';

const g = (id: string, kind: string, o: Partial<{ state: string; household: number }> = {}) => ({ id, name: id, kind, state: 'active', household: 0, ...o });
const names = (x: ReturnType<typeof whose>) => x.map((w) => w.name);

test('someone with no group, or only a neighbourhood, still has a plan for home', () => {
  assert.deepEqual(whose([]), [{ id: '', name: 'My home', side: 'home', mine: true }]);
  assert.deepEqual(names(whose([g('street', 'Neighbourhood')])), ['My home', 'street']);
});
test('a family group takes the place of the plan for home, and comes first', () => {
  assert.deepEqual(names(whose([g('street', 'Neighbourhood'), g('us', 'Family')])), ['us', 'street']);
});
test('groups that were left or have no starter plans are not shown', () => {
  assert.deepEqual(names(whose([g('old', 'Neighbourhood', { state: 'left' }), g('later', 'Family', { state: 'pending' }), g('work', 'Organization'), g('friends', 'Friends')])), ['My home']);
});
test('with two families, only the one that shares this household uses its plan', () => {
  const two = whose([g('a', 'Family'), g('b', 'Family', { household: 1 })]);
  assert.deepEqual(two.map((w) => [w.name, w.mine]), [['b', true], ['a', false]]);
  // Neither says it is this home, so the phone's own plan stays its own.
  assert.deepEqual(names(whose([g('a', 'Family'), g('b', 'Family')])), ['My home', 'a', 'b']);
});

test('jobs are left out only when a home said it has no need of them', () => {
  const alert = PLANS[0].sides[0].moments.find((m) => m.id === 'alert')!.home;
  const keys = (f: ReturnType<typeof fits>) => jobsFor(alert, f).map((j) => j.key);
  assert.equal(keys(fits()).length, alert.jobs.length);
  const none = keys(fits({ needs: ['None'], pets: ['None'] }));
  for (const k of ['kidswith', 'pickup', 'pets', 'livestock', 'help', 'medicine', 'power']) assert.ok(!none.includes(k), k);
  assert.ok(none.includes('papers'));
  assert.ok(keys(fits({ needs: ['None'], pets: ['None'] }, ['Children'])).includes('kidswith'));
  assert.deepEqual([fits({ pets: ['Livestock'] }).pets, fits({ pets: ['Livestock'] }).livestock], [false, true]);
  assert.equal(fits({ needs: [], pets: [] }).children, undefined);
});

test('the basics come from what is saved, and never from another home', () => {
  const answers = { plan: { meet: ' The mailbox ', contact: 'Aunt May' }, routes: { main: 'Highway', second: 'Forest road' } };
  const places = [{ type: 'meet', what: 'Field' }, { type: 'route', what: 'Lake road' }, { type: 'water', what: 'Creek' }];
  const of = (w: ReturnType<typeof whose>[number], x = { answers, places, rows: {} as Record<string, { v?: unknown }> }) => Object.fromEntries(basics(w, x).map((b) => [b.key, b.value]));
  const [home] = whose([]);
  assert.deepEqual(of(home), { meet: 'The mailbox', far: '', contact: 'Aunt May', ways: 'Highway, or Forest road', pickup: '' });
  assert.equal(of(home, { answers: {} as typeof answers, places, rows: {} }).meet, 'Field');
  const other = { id: 'x', name: 'x', side: 'home' as const, mine: false };
  assert.deepEqual(of(other), { meet: 'Field', ways: 'Lake road' });
  assert.deepEqual(of({ ...other, side: 'hood' }, { answers, places, rows: { 'map.area': { v: 'Units 1 to 9' } } }), { meet: 'Field', ways: 'Lake road', area: 'Units 1 to 9' });
});

test('an Order and being out leave a neighbourhood no roles', () => {
  const moments = PLANS.find((p) => p.id === 'wildfire')!.sides[0].moments;
  for (const id of ['order', 'out']) assert.equal(moments.find((m) => m.id === id)!.hood.roles, undefined);
});
test('a hacked account is not a plan for neighbours', () => {
  const cyber = PLANS.find((p) => p.id === 'cyber')!;
  assert.deepEqual(sidesFor(cyber.sides, 'hood').map((s) => s.id), ['down']);
  assert.equal(sidesFor(cyber.sides, 'home').length, 2);
});
test('no starter role needs special equipment that a group may not have', () => {
  assert.ok(!ROLES.some((r) => /hydrant|hose/i.test(r.title)));
});
