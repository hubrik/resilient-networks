// What Home offers next, and in what order.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SCENARIOS } from '../src/content/scenarios.ts';
import { STEPS, personal } from '../src/content/steps.ts';
import { moreLine, LATER, PRACTISE_EVERY, practiceFor, whatNext, type NextInput } from '../src/lib/core/next.ts';
import { basics, whose } from '../src/lib/core/plans.ts';

const DAY = 86400_000;
const NOW = Date.parse('2026-12-24T18:00:00Z');
const IDS = personal(STEPS).map((s) => s.id);
const steps = (done: number): NextInput['steps'] => IDS.map((id, i) => ({ id, title: id, summary: '', minutes: 5, done: i < done ? 1 : 0, complete: i < done }));
const PLAN = { plan: { meet: 'Mailboxes', meetFar: 'Library', contact: 'Ana', pickup: 'Bo and Cy' }, routes: { main: 'Highway', second: 'Old road' } };
type G = { id: string; kind: string; practised?: Record<string, number> };
const owners = (answers: Record<string, Record<string, unknown>>, practised: Record<string, number> = {}, groups: G[] = []): NextInput['owners'] =>
  whose(groups.map((g) => ({ id: g.id, name: g.id, kind: g.kind, state: 'active', household: 0 }))).map((w) => ({
    ...w, basics: basics(w, { answers, places: [], rows: {} }), fit: {}, changes: {}, canEdit: true, dangers: undefined,
    practised: w.mine ? practised : groups.find((g) => g.id === w.id)?.practised ?? {},
  }));
const IN = { family: 'in', near: 'in', town: 'in' } as const;
const NONE = { family: 'none', near: 'none', town: 'none' } as const;
const input = (o: Partial<NextInput> = {}): NextInput => ({ now: NOW, steps: steps(IDS.length), fixes: [], kit: [], kitAt: NOW, noHome: false, levels: IN, hood: true, setups: [], owners: owners(PLAN, { 'house.ours': NOW }), later: {}, ...o });
const keys = (o: Partial<NextInput>) => whatNext(input(o)).list.map((n) => n.key);
const setup = (id: string, o: Partial<NextInput['setups'][number]> = {}): NextInput['setups'][number] => ({ id, name: id, type: 'Neighbourhood', kind: 'Neighbourhood', done: 1, total: 8, next: { id: 'map', title: 'Map the homes', summary: 'Which homes', minutes: 30 }, putOff: false, yearly: false, ...o });

test('someone new sees their own first step, then their family. The household plan and practices come later', () => {
  const list = keys({ steps: steps(0), levels: NONE, owners: owners({}) });
  assert.deepEqual(list, ['step:app', 'level:family']);
  const after = keys({ levels: NONE, owners: owners({}) });
  assert.deepEqual(after.slice(0, 2), ['level:family', 'gap::meet'], 'someone with no family group still gets to the household plan');
  assert.ok(keys({ steps: steps(0), owners: owners({}, {}, [{ id: 'us', kind: 'Family' }]) }).includes('gap:us:meet'), 'a family does not wait for one person’s list');
});
test('when all is done there is nothing to do, until a practice is due again', () => {
  assert.deepEqual(keys({}), []);
  assert.equal(whatNext(input()).practisedAt, NOW);
  assert.deepEqual(keys({ owners: owners(PLAN, { 'house.ours': NOW - PRACTISE_EVERY - DAY }) }), ['practice:']);
});
test('a promise comes first, then getting ready, then a new group', () => {
  assert.deepEqual(keys({ fixes: [{ id: 'f', what: 'Buy a radio' }], steps: steps(3), setups: [setup('street')] }), ['fix:f', 'step:papers', 'setup:street']);
});
test('a group whose setup was put off on its own page comes last', () => {
  assert.deepEqual(keys({ setups: [setup('later', { putOff: true }), setup('now')], owners: owners(PLAN) }), ['setup:now', 'practice:', 'setup:later']);
});
test('a gap in a plan is offered one at a time, and not while setup would fill it', () => {
  const bare = { ...PLAN, plan: { pickup: 'Bo and Cy' } };
  const o = owners(bare, { 'house.ours': NOW }, [{ id: 'street', kind: 'Neighbourhood', practised: { 'wildfire.wildfire': NOW } }]);
  assert.deepEqual(keys({ owners: o }).filter((k) => k.startsWith('gap:')), ['gap::meet', 'gap:street:meet']);
  assert.deepEqual(keys({ owners: o, setups: [setup('street')] }).filter((k) => k.startsWith('gap:')), ['gap::meet']);
  assert.deepEqual(keys({ owners: o, later: { 'gap::meet': NOW + DAY } }).filter((k) => k.startsWith('gap::')), ['gap::far']);
});
test('a family still being set up can practise at home, and a street practises as part of its setup', () => {
  const two = (id: string, kind: string) => keys({ setups: [setup(id)], owners: owners(PLAN, {}, [{ id, kind }]) });
  assert.deepEqual(two('us', 'Family'), ['setup:us', 'practice:us']);
  assert.deepEqual(two('street', 'Neighbourhood'), ['setup:street', 'practice:']);
});
test('"Not now" moves on to the next thing, and it comes back by itself', () => {
  const later = { 'step:app': NOW + LATER };
  assert.equal(keys({ steps: steps(0), later })[0], 'step:warnings');
  assert.equal(keys({ steps: steps(0), later, now: NOW + LATER + DAY, kitAt: NOW + LATER })[0], 'step:app');
  const all = whatNext(input({ steps: steps(IDS.length - 1), later: { [`step:${IDS.at(-1)}`]: NOW + LATER } }));
  assert.deepEqual([all.list.length, all.putOff], [0, 1]);
});
test('saving home comes right after the step under way, and can be put off', () => {
  assert.deepEqual(keys({ steps: steps(3), noHome: true, levels: NONE }), ['step:papers', 'home', 'level:family']);
  assert.deepEqual(keys({ noHome: true, later: { home: NOW + DAY } }), []);
});
test('kit dates show two weeks ahead, and the whole kit once a year', () => {
  assert.deepEqual(keys({ kit: [{ what: 'Water', expires: NOW + 60 * DAY }] }), []);
  const [soon] = whatNext(input({ kit: [{ what: 'Food', expires: NOW + 10 * DAY }, { what: 'Water', expires: NOW + 60 * DAY }] })).list;
  assert.deepEqual([soon.title, soon.detail], ['Replace: Food', 'Runs out within two weeks']);
  assert.equal(whatNext(input({ kit: [{ what: 'Food', expires: NOW - DAY }] })).list[0].detail, 'Past its date');
  assert.deepEqual(keys({ kitAt: NOW - 366 * DAY }), ['kit']);
});
test('a home practises something new before it repeats anything', () => {
  const home = (practised: Record<string, number>) => practiceFor({ side: 'home', practised, dangers: undefined })!;
  const first = home({});
  const seen: Record<string, number> = {};
  const n = new Set(SCENARIOS.filter((s) => s.plan).map((s) => `${s.plan!.id}.${s.plan!.side}`)).size;
  for (let i = 0; i < n; i++) {
    const s = home(seen);
    const key = `${s.plan!.id}.${s.plan!.side}`;
    if (seen[key]) return assert.equal(s.id, first.id);
    seen[key] = NOW + i;
  }
  assert.ok(Object.keys(seen).length > 3);
});
test('a step of a group’s setup says what it is about, and leads to the whole list', () => {
  const [n] = whatNext(input({ setups: [setup('town')] })).list;
  assert.deepEqual([n.detail, n.href, n.all], ['Which homes. About 30 min', '/setup-step?group=town&step=map', { href: '/setup?group=town', label: '1 of 8 done. See all' }]);
});
test('setting up a group says what kind of group it is', () => {
  assert.equal(whatNext(input({ setups: [setup('The Lees', { type: 'Extended family' })] })).list[0].label, 'Set up The Lees · Extended family');
});

test('the row for everything else on Home says what is behind it, and never hides a failed alert check', () => {
  const none = { unsure: false, news: 0, joining: 0, promised: 0, ideas: 0 };
  assert.equal(moreLine({ ...none, news: 1, joining: 1, ideas: 4 }), 'News, someone to confirm and ideas');
  assert.equal(moreLine({ ...none, ideas: 1 }), 'Ideas');
  assert.equal(moreLine({ ...none, news: 2, unsure: true }), 'Official alerts could not be checked');
  assert.equal(moreLine(none), 'Official alerts');
});

test('groups come from the inside out: each ring is set up before the next one is offered', () => {
  const levels = { family: 'in', near: 'none', town: 'none' } as const;
  assert.deepEqual(keys({ levels, setups: [setup('work', { kind: 'Organization' }), setup('us', { kind: 'Family' })] }), ['setup:us', 'level:near', 'setup:work']);
  assert.deepEqual(keys({ levels, later: { 'level:near': NOW + DAY } }), ['level:town'], '"Not now" moves outward');
  assert.deepEqual(keys({ levels: { ...IN, family: 'waiting' } }), [], 'someone who asked to join is not asked again');
  assert.deepEqual(keys({ hood: false, levels: { ...IN, town: 'none' } }), ['hood', 'level:town'], 'relatives or friends light the ring, and a neighbourhood is still suggested');
  assert.deepEqual(keys({ hood: false, levels: { ...IN, near: 'none' } }), ['level:near'], 'only one of the two at a time');
});
