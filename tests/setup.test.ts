// A group's guided setup and to-do list: worked out the same on every phone, and merged when phones were offline.
import assert from 'node:assert/strict';
import test from 'node:test';
import { KINDS, whoSees } from '../src/content/kinds.ts';
import { SETUPS, canGo, readBy, setupOf } from '../src/content/setup.ts';
import { exportGroup } from '../src/lib/core/backup.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { basics, sideOf } from '../src/lib/core/plans.ts';
import { PURPOSE_KEY, YEAR, atHome, fitting, fromOldSteps, fromOwnPlan, purposeOf, stepProgress, taskState, type Facts, type SetupData, type SetupRows } from '../src/lib/core/setup.ts';
import { yearlyState } from '../src/lib/core/yearly.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const NOW = Date.parse('2026-12-22T18:00:00Z');
const DAY = 86400_000;
const NONE: Facts = { offers: 0, matches: 0, asked: 0, members: 1, organizers: 1, meetings: 0, met: 0, meetingPlaces: 0, places: 0, skills: 0, dated: 0, drills: 0 };
const steps = SETUPS.Neighbourhood!.steps;
const step = (id: string) => steps.find((s) => s.id === id)!;

test('a task ticks itself when the app can see it is done, and cannot be claimed twice', () => {
  const near = step('tree').tasks.find((t) => t.key === 'near')!;
  assert.equal(taskState({}, 'x', [], NOW, near, NONE).done, false);
  const s = taskState({}, 'x', [], NOW, near, { ...NONE, meetingPlaces: 1 });
  assert.deepEqual([s.done, s.auto], [true, true]);
});

test('yearly tasks come back after a year, others do not', () => {
  const old: SetupData = { v: true, on: NOW - YEAR - DAY };
  assert.deepEqual([taskState(old, 'x', [], NOW, { yearly: true }).done, taskState(old, 'x', [], NOW, { yearly: true }).stale], [false, true]);
  assert.equal(taskState(old, 'x', [], NOW).done, true);
  assert.equal(taskState({ v: true, on: NOW - DAY }, 'x', [], NOW, { yearly: true }).done, true);
});

test('a member can say a task is done, and an organizer can untick it', () => {
  const said = [{ to: 'x', owner: 'ben', at: NOW - DAY, done: true }];
  const s = taskState({}, 'x', said, NOW);
  assert.deepEqual([s.done, s.by], [true, 'ben']);
  assert.equal(taskState({ v: false, on: NOW }, 'x', said, NOW).done, false, 'unticked after they said so');
  assert.equal(taskState({ v: false, on: NOW - 2 * DAY }, 'x', said, NOW).done, true, 'said again after it was unticked');
  assert.equal(taskState({}, 'y', said, NOW).done, false, 'only the task they answered');
  assert.deepEqual(taskState({}, 'x', [{ to: 'x', owner: 'cy', at: NOW }], NOW).offers, ['cy']);
});

test('steps fit the place, and "not for us" never leaves a group stuck', () => {
  const map = step('map');
  const keys = (v?: string) => fitting(map, v ? { 'map.place': { v: [v] } } : {}).map((t) => t.key);
  assert.ok(!keys().includes('exits') && !keys('Houses').includes('exits'));
  assert.ok(keys('One building').includes('exits') && keys('Both').includes('exits'));
  const risks = step('risks');
  const rows: Record<string, SetupData> = Object.fromEntries(risks.tasks.map((t) => [`risks.${t.key}`, { v: t.key === 'dangers' ? ['Flood'] : true, on: NOW }]));
  rows['risks.fire'] = { skip: true };
  assert.equal(stepProgress(risks, rows, NONE, [], NOW).complete, true);
  assert.equal(stepProgress(risks, { ...rows, 'risks.dangers': { v: [], on: NOW } }, NONE, [], NOW).complete, false);
});

test('ticks from before setup belonged to a group are kept, with a place for what was written', () => {
  const { rows, tasks } = fromOldSteps({
    'org-team': { names: 'Sam and Lee', asked: false }, 'org-map': { area: 'Heddlestone', homes: true },
    'org-tree': { muster: 'The common house' }, 'org-skills': { medical: true }, household: { people: '3' },
  });
  assert.deepEqual(rows, { 'map.area': 'Heddlestone', 'map.homes': true });
  assert.deepEqual(tasks, ['Ask to organize with us: Sam and Lee', 'Put our meeting point in Places: The common house']);
  // Every key it writes must still be a real task.
  const all = fromOldSteps(new Proxy({}, { get: () => new Proxy({}, { get: () => true }) }));
  for (const k of Object.keys(all.rows)) assert.ok(steps.some((s) => s.tasks.some((t) => `${s.id}.${t.key}` === k)), k);
});

test('changing who does a task keeps its tick, and works with no group key or connection', async () => {
  const p = await phone('Ana');
  const g = await p.group('Street');
  await p.engine.setSetup(g, 'map.homes', { v: true, on: 5 });
  await p.engine.setSetup(g, 'map.homes', { who: 'u1' });
  assert.deepEqual(JSON.parse((await p.one('SELECT data FROM setup'))!.data), { v: true, on: 5, who: 'u1' });
  const out = JSON.parse(await exportGroup(p.db, g));
  assert.deepEqual(out.setup, [{ task: 'map.homes', v: true, on: 5, who: 'Former member' }]);
  await p.engine.leave(g);
  assert.equal((await p.all('SELECT * FROM setup')).length, 0);
});

test('a step’s title says what to do, also where it stands alone', () => {
  const VERBS = 'Agree|Check|Choose|Decide|Find|Form|Get|Host|Invite|Know|Learn|Line up|Link|List|Look out|Map|Meet|Name|Offer|Pack|Pair up|Plan|Pool|Practise|Reach|Run|Set up|Stock|Test';
  const all = KINDS.filter((x) => !x.hidden).flatMap((k) => setupOf({ kind: k.as?.kind ?? k.kind }, Object.fromEntries(Object.entries(k.as?.rows ?? {}).map(([key, v]) => [key, { v }])))!.steps);
  assert.deepEqual(all.map((s) => s.title).filter((x) => !new RegExp(`^(${VERBS}) `).test(x)), []);
});
test('each kind has its own steps, and answers bring tasks in or take them out', () => {
  const titles = new Set<string>();
  for (const k of KINDS.filter((x) => !x.hidden)) titles.add(setupOf({ kind: k.as?.kind ?? k.kind }, Object.fromEntries(Object.entries(k.as?.rows ?? {}).map(([key, v]) => [key, { v }])))!.steps.map((s) => s.title).join());
  assert.equal(titles.size, 8);
  const area = (v?: string) => setupOf({ kind: 'City or region' }, v ? { 'about.area': { v: [v] } } : {})!;
  assert.equal(area().steps, area('One city or town').steps, 'started before the two were apart');
  for (const k of ['One city or town', 'Several communities']) for (const s of area(k).steps) for (const t of s.tasks) assert.ok(!t.go || canGo(t.go, { broadcast: 1 }), `${k} ${s.id}.${t.key}: goes to a page these groups do not have`);
  const care = SETUPS.Family!.steps.find((s) => s.id === 'care')!;
  const keys = (has?: string[]) => fitting(care, has ? { 'about.has': { v: has } } : {}).map((t) => t.key);
  assert.deepEqual(keys(), ['pickup', 'pets', 'medicine', 'keys'], 'never asked, so nothing is hidden');
  assert.deepEqual(keys([]), ['keys']);
  assert.deepEqual(keys(['Pets']), ['pets', 'keys']);
  const dangers = SETUPS.Family!.steps.find((s) => s.id === 'dangers')!;
  const fire = (main?: string[]) => fitting(dangers, main ? { 'dangers.main': { v: main } } : {}).some((t) => t.key === 'fire');
  assert.deepEqual([fire(), fire(['Flood']), fire(['Flood', 'Wildfire'])], [false, false, true], 'only a family that wildfire could reach');
  const street = setupOf({ kind: 'Community' }, { 'about.steps': { v: ['One street or building'] } })!;
  assert.equal(street.steps, SETUPS.Neighbourhood!.steps);
  assert.equal(street.questions, SETUPS.Community!.questions, 'and it can be changed back');
});

test('every written answer says why it is asked, and where it is read', () => {
  for (const k of KINDS.filter((x) => !x.hidden)) {
    const kind = k.as?.kind ?? k.kind;
    const about = Object.fromEntries(Object.entries(k.as?.rows ?? {}).map(([key, v]) => [key, { v }]));
    for (const s of setupOf({ kind }, about)!.steps) for (const t of s.tasks.filter((x) => x.type === 'text')) {
      const key = `${s.id}.${t.key}`;
      assert.ok(t.ask, `${k.kind} ${key}: does not say why`);
      const inPlans = basics({ id: 'g', name: 'G', side: sideOf(kind)!, mine: false }, { answers: {}, places: [], rows: { [key]: { v: 'My words' } } }).some((b) => b.value === 'My words');
      assert.equal(readBy(t, kind).includes('in Plans'), inPlans, `${k.kind} ${key}: Plans`);
      assert.equal(readBy(t, kind).includes('at the top'), purposeOf({ purpose: '' }, { [key]: { v: 'My words' } }) === 'My words', `${k.kind} ${key}: the group’s page`);
    }
  }
  const street = setupOf({ kind: 'Community' }, { 'about.steps': { v: ['One street or building'] } })!;
  assert.ok(!readBy(street.steps.find((s) => s.id === 'map')!.tasks.find((t) => t.key === 'area')!, 'Community').includes('in Plans'));
});

test('what a city wrote about its purpose replaces what the group started with', () => {
  const g = { purpose: 'What it started with' };
  assert.equal(purposeOf(g, {}), g.purpose);
  assert.equal(purposeOf(g, { [PURPOSE_KEY]: { v: ' ' } }), g.purpose);
  assert.equal(purposeOf(g, { [PURPOSE_KEY]: { v: 'A backup network' } }), 'A backup network');
});

test('a workplace starts out private, and says so', () => {
  const org = KINDS.find((k) => k.kind === 'Organization')!;
  assert.ok(org.quiet && org.noLocation && org.confirm);
  for (const quiet of [true, false]) assert.ok(whoSees(org, quiet).includes('Nobody shares where they are.'));
  assert.ok(!canGo('meeting', { broadcast: 1 }) && canGo('meeting', { broadcast: 0 }) && canGo('place', { broadcast: 1 }));
});

test('a family starts from what the organizer already did, without copying what they wrote', () => {
  const own = { household: { pets: ['Dog'], needs: ['Young children', 'Mobility'] }, warnings: { regional: true }, routes: { main: 'Highway 6' }, plan: { contact: 'Aunt Jo 555' } };
  assert.deepEqual(fromOwnPlan(own), ['dangers.signup', 'reach.contact']);
  for (const k of fromOwnPlan({ warnings: { regional: true }, routes: { main: 'a', second: 'b' }, plan: { contact: 'c' } })) assert.ok(SETUPS.Family!.steps.some((s) => s.tasks.some((t) => `${s.id}.${t.key}` === k)), k);
  assert.deepEqual(atHome(own.household), ['Children', 'Pets', 'Someone who needs extra help']);
  assert.deepEqual(atHome({ pets: ['None'], needs: ['None'] }), []);
});

// ------------------------------------------------------------- several phones
const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const all = async (...ps: Phone[]) => { for (let i = 0; i < 2; i++) for (const p of ps) await p.sync(); };
const rows = async (p: Phone, g: string) =>
  Object.fromEntries((await p.all('SELECT key, data FROM setup WHERE group_id = ? ORDER BY key', g)).map((r) => [r.key, JSON.parse(r.data)]));

async function join(host: Phone, g: string, other: Phone) {
  const inv = await host.engine.invite(g, { inPerson: true });
  await host.sync();
  const id = await other.engine.acceptPayload(decodeInvite((await host.engine.invitePayload(inv))!)!, true);
  await all(other, host, other);
  return id;
}
/** Ana and Ben organize; Cy is a member. */
async function trio() {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const g = await a.group('Heddlestone');
  const gb = await join(a, g, b);
  const gc = await join(a, g, c);
  await a.engine.makeOrganizer(g, await b.uid());
  await all(a, b, c);
  return { a, b, c, g, gb, gc };
}

test('two organizers work offline, and both phones end up with both changes', opts, async () => {
  const { a, b, c, g, gb, gc } = await trio();
  a.net.on = b.net.on = false;
  await a.engine.setSetup(g, 'map.homes', { v: true });
  await b.engine.setSetup(gb, 'pantry.where', { v: 'Common house' });
  // The same task on both: the newest wins everywhere.
  await a.engine.setSetup(g, 'map.area', { v: 'North side' });
  b.clock.skew = 1000;
  await b.engine.setSetup(gb, 'map.area', { v: 'Both sides' });
  a.net.on = b.net.on = true;
  await all(b, a, c);
  const want = { 'map.area': { v: 'Both sides' }, 'map.homes': { v: true }, 'pantry.where': { v: 'Common house' } };
  for (const [p, id] of [[a, g], [b, gb], [c, gc]] as const) assert.deepEqual(await rows(p, id), want, p.name);
});

test('members cannot change setup or tasks, but their answers reach everyone', opts, async () => {
  const { a, b, c, g, gb, gc } = await trio();
  const task = await a.engine.saveItem(g, 'task', { what: 'Borrow a projector' });
  await a.engine.setSetup(g, 'team.ask', { v: true });
  await all(a, b, c);
  await c.engine.setSetup(gc, 'team.ask', { v: false });
  await c.engine.setSetup(gc, 'team.split', { v: true });
  await c.engine.saveItem(gc, 'task', { what: 'Changed by Cy' }, task);
  await c.engine.saveItem(gc, 'reply', { to: 'setup:map.homes', done: true });
  await all(c, a, b);
  assert.deepEqual(await rows(a, g), { 'team.ask': { v: true } });
  assert.deepEqual(await rows(b, gb), { 'team.ask': { v: true } });
  assert.equal(JSON.parse((await b.one("SELECT data FROM items WHERE kind = 'task'"))!.data).what, 'Borrow a projector');
  const r = (await b.one("SELECT data, owner FROM items WHERE kind = 'reply'"))!;
  assert.deepEqual([JSON.parse(r.data), r.owner], [{ to: 'setup:map.homes', done: true }, await c.uid()]);
});

test('setup outlasts the organizer who did it: someone who joins later still gets it', opts, async () => {
  const { a, b, c, g, gb } = await trio();
  await a.engine.setSetup(g, 'map.homes', { v: true });
  await all(a, b, c);
  await a.engine.leave(g);
  await a.sync();
  await all(b, c, b);
  const d = await phone('Dee');
  const gd = await join(b, gb, d);
  await all(b, d);
  assert.deepEqual(await rows(d, gd), { 'map.homes': { v: true } });
});

test('in a workplace, staff follow the steps but do not see each other', opts, async () => {
  const [a, b, c] = [await phone('Lead'), await phone('Ben'), await phone('Cy')];
  const g = await a.group('Bakery', 'Organization');
  await a.db.runAsync('UPDATE groups SET broadcast = 1 WHERE id = ?', g);
  const inv = await a.engine.invite(g, { inPerson: true });
  const invitation = decodeInvite((await a.engine.invitePayload(inv))!)!;
  assert.equal(invitation.q, 1, 'the invitation says so before anyone joins');
  b.net.on = false;
  const gb = await b.engine.acceptPayload(invitation, true);
  assert.equal((await b.one('SELECT broadcast FROM groups'))!.broadcast, 1, 'even offline');
  b.net.on = true;
  const gc = await c.engine.acceptPayload(invitation, true);
  await a.engine.setSetup(g, 'elsewhere.place', { v: 'The church hall' });
  const task = await a.engine.saveItem(g, 'task', { what: 'Test the backup' });
  await all(a, b, c, a, b, c);
  await b.engine.saveItem(gb, 'reply', { to: task, done: true });
  await b.say('checkin', 'ok');
  await all(b, a, c);
  assert.deepEqual(await rows(c, gc), { 'elsewhere.place': { v: 'The church hall' } });
  assert.equal((await a.all("SELECT * FROM items WHERE kind = 'reply'")).length, 1, 'the organizer hears the answer');
  assert.equal((await c.all("SELECT * FROM items WHERE kind = 'reply'")).length, 0, 'a colleague does not');
  assert.equal((await c.all('SELECT * FROM checkins')).length, 0);
  assert.equal((await c.all('SELECT * FROM members')).length, 2, 'only the lead and themselves');
});

test('the yearly check comes due a year after the group starts, then a year after the oldest answer', () => {
  const now = 10 * YEAR;
  const ago = (d: number) => ({ v: true, on: now - d * 86400_000 });
  const s = (rows: SetupRows, since = 0) => yearlyState(rows, ['contacts', 'places'], since, now);
  assert.equal(s({}, now - 100 * 86400_000).due, false);
  assert.equal(s({}).due, true);
  const half = s({ 'yearly.contacts': ago(3) });
  assert.deepEqual([half.due, half.complete, half.items.map((i) => i.done)], [true, false, [true, false]]);
  const all = s({ 'yearly.contacts': ago(3), 'yearly.places': ago(20) });
  assert.deepEqual([all.due, all.complete, all.next], [false, true, now - 20 * 86400_000 + YEAR]);
  assert.equal(s({ 'yearly.contacts': ago(3), 'yearly.places': ago(370) }).due, true);
});
