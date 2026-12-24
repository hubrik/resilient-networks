// Whose plans a person sees, what each one shows, and where its basics come from.
import assert from 'node:assert/strict';
import test from 'node:test';
import { PLANS, partOf, ROLES, roleOf, WHO } from '../src/content/plans.ts';
import { KINDS } from '../src/content/kinds.ts';
import { SCENARIOS } from '../src/content/scenarios.ts';
import { TREE } from '../src/content/tree.ts';
import { exportGroup } from '../src/lib/core/backup.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { gaps, leftOver, oneName, practiceAt, practicesFor, practisedAt, type GapOwner } from '../src/lib/core/gaps.ts';
import { asks, basics, byDanger, COMPANY, companyIn, deal, fits, fitWith, jobsFor, jobsNow, move, ourJobs, ourRoles, readChange, rolesAt, sideOf, sidesFor, stepsFrom, upNext, whose, type Changes } from '../src/lib/core/plans.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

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
  assert.deepEqual(names(whose([g('old', 'Neighbourhood', { state: 'left' }), g('later', 'Family', { state: 'pending' }), g('newer', 'A kind from a later version')])), ['My home']);
  // Whoever is closest by comes first.
  assert.deepEqual(names(whose([g('town', 'City or region'), g('work', 'Organization'), g('cousins', 'Extended family'), g('street', 'Neighbourhood')])), ['My home', 'street', 'cousins', 'work', 'town']);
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

// ------------------------------------------------------------- making a plan your own
const fire = PLANS.find((p) => p.id === 'wildfire')!.sides[0];
const here = fire.moments.find((m) => m.id === 'here')!;
const keysOf = (x: { key: string }[]) => x.map((j) => j.key);

test('a home can reword, leave out, add and sort jobs, and what it did not touch stays', () => {
  const starters = keysOf(here.hood.jobs);
  const c: Changes = {
    [`here.${starters[1]}`]: { text: 'Honk.' }, [`here.${starters[2]}`]: { off: true }, 'here.ownaaaa': { text: 'Turn on the sprinklers', rank: -1 },
    'alert.papers': { off: true }, 'here.longgone': { off: true, rank: 3 },
  };
  const { shown, hidden } = ourJobs('here', here.hood, c, {});
  assert.deepEqual(keysOf(shown), ['ownaaaa', starters[0], starters[1], ...starters.slice(3)]);
  assert.deepEqual([shown[0].ours, shown[1].ours, shown[2].ours, shown[2].text], ['added', undefined, 'changed', 'Honk.']);
  assert.deepEqual(keysOf(hidden), [starters[2]]);
  // Emptied words bring the starter's own back.
  assert.equal(ourJobs('here', here.hood, { [`here.${starters[1]}`]: readChange({ text: '  ' }) }, {}).shown[1].text, here.hood.jobs[1].text);
});

test('what keeps people safe can be moved, but not reworded or left out', () => {
  const order = fire.moments.find((m) => m.id === 'order')!;
  const { shown, hidden } = ourJobs('order', order.hood, { 'order.stop': { off: true, text: 'Keep going', rank: 9 } }, {});
  const stop = shown.find((j) => j.key === 'stop')!;
  assert.deepEqual([stop.text, stop.ours, shown.at(-1)!.key, hidden.length], [order.hood.jobs.find((j) => j.key === 'stop')!.text, undefined, 'stop', 0]);
});

test('sorting moves one thing past its neighbour, even when two people gave the same rank', () => {
  const sorted = (l: { key: string; rank: number }[]) => [...l].sort((a, b) => a.rank - b.rank || (a.key < b.key ? -1 : 1));
  const after = (l: { key: string; rank: number }[], key: string, by: 1 | -1) => {
    const m = new Map(move(l, key, by));
    return keysOf(sorted(l.map((x) => ({ ...x, rank: m.get(x.key) ?? x.rank })))).join('');
  };
  const l = ['a', 'b', 'c', 'd'].map((key, rank) => ({ key, rank }));
  assert.deepEqual([after(l, 'c', -1), after(l, 'b', -1), after(l, 'b', 1), after(l, 'c', 1), after(l, 'a', -1), after(l, 'd', 1)], ['acbd', 'bacd', 'acbd', 'abdc', 'abcd', 'abcd']);
  assert.equal(move(l, 'c', -1).length, 1);
  assert.equal(after([{ key: 'a', rank: 1 }, { key: 'b', rank: 1 }, { key: 'c', rank: 1 }], 'c', -1), 'acb');
});

test('an added role shows in its own moment, and moving a role moves it in every moment', () => {
  const c: Changes = { 'role.ownhydrant': { title: 'Hydrant', steps: ['Do not work alone.'], at: ['here'], rank: 1.5 }, 'role.scribe': { rank: -1 }, 'role.traffic': { off: true } };
  const roles = ourRoles(fire, roleOf, c, {}).shown;
  const at = (id: string) => keysOf(rolesAt(fire.moments.find((m) => m.id === id)!, roles));
  assert.deepEqual(at('here'), ['scribe', 'lead', 'ownhydrant', 'sweepers', 'firstaid', 'lookout']);
  assert.deepEqual(at('alert').slice(0, 2), ['scribe', 'lead']);
  assert.ok(!at('alert').includes('ownhydrant'));
  // Nothing brings roles back to an Order.
  assert.deepEqual(at('order'), []);
});
test('the starter order of roles is the same in every moment of a plan', () => {
  for (const p of PLANS) for (const s of p.sides) {
    const roles = ourRoles(s, roleOf, {}, {}).shown;
    for (const m of s.moments) assert.deepEqual(keysOf(rolesAt(m, roles)), m.hood.roles ?? [], `${p.id} ${m.id}`);
  }
});

test('a "yes" said anywhere wins over an old "no", and a group is only asked what matters', () => {
  assert.equal(fitWith({ children: true }, { 'fit.children': { v: false } }).children, true);
  assert.equal(fitWith({ children: false }, { 'fit.children': { v: true } }).children, true);
  assert.equal(fitWith({}, { 'fit.nocar': { v: false } }).nocar, false);
  assert.deepEqual(asks(PLANS[0].sides, 'hood', roleOf), ['pets', 'livestock', 'nocar']);
  const left = keysOf(ourRoles(fire, roleOf, {}, { nocar: false, pets: false, livestock: true }).shown);
  assert.ok(!left.includes('rides') && left.includes('animals'));
});

test('with few people at home, the most important jobs come first for each of them', () => {
  assert.deepEqual(deal([1, 2, 3, 4, 5], 2), [[1, 3, 5], [2, 4]]);
  assert.deepEqual(deal([1], 3), [[1], [], []]);
});
test('plans for the dangers a group named come first', () => {
  assert.deepEqual(byDanger(PLANS, ['Long power outage']).map((p) => p.id), ['cyber', 'wildfire', 'house', 'flood', 'quake', 'winter', 'heat', 'child']);
  assert.deepEqual(byDanger(PLANS, ['Flood', 'Earthquake']).map((p) => p.id).slice(0, 2), ['flood', 'quake']);
  assert.deepEqual(byDanger(PLANS, ['Extreme heat', 'Winter storm']).map((p) => p.id).slice(0, 2), ['winter', 'heat']);
  assert.deepEqual(byDanger(PLANS, undefined).map((p) => p.id), PLANS.map((p) => p.id));
});

test('a pasted role card becomes steps, word for word', () => {
  assert.deepEqual(stepsFrom('RESPONSIBILITIES\n1. Take the list and\n   the vest.\n2. Say:\n   • Where is it?\n   • How big?\n\n10.Open it slowly.\n'),
    ['RESPONSIBILITIES', 'Take the list and the vest.', 'Say:\n• Where is it?\n• How big?', 'Open it slowly.']);
  assert.deepEqual(stepsFrom('- Knock\n- Call out'), ['Knock', 'Call out']);
  const steps = ['Take the vest.', 'Say:\n• Where?\n• How big?'];
  assert.deepEqual(stepsFrom(steps.map((s, i) => `${i + 1}. ${s}`).join('\n')), steps, 'opening and saving changes nothing');
});
test('what comes from another phone is cut down to what this version understands', () => {
  assert.deepEqual(readChange({ off: 'yes', rank: 'NaN', text: 5, steps: ['a', 3, ''], extra: 1, v: 0 }), { steps: ['a'] });
  assert.deepEqual(readChange(null), {});
});

test('typing and moving at the same moment keeps both', async () => {
  const p = await phone('Ana');
  await Promise.all([p.engine.setPlan('', 'child', 'first.spot', { text: 'Wait at the gate' }), p.engine.setPlan('', 'child', 'first.spot', { rank: 0.5 })]);
  assert.deepEqual(JSON.parse((await p.one('SELECT data FROM plans'))!.data), { text: 'Wait at the gate', rank: 0.5 });
});
test('changes for a home stay on the phone until they are given to the family, and never replace its own', async () => {
  const p = await phone('Ana');
  await p.engine.setPlan('', 'wildfire', 'here.report', { text: 'mine' });
  await p.engine.setPlan('', 'wildfire', 'here.tell', { off: true });
  const g = await p.group('Us', 'Family');
  await p.engine.setPlan(g, 'wildfire', 'here.report', { text: 'theirs' });
  await p.engine.givePlans(g);
  assert.deepEqual((await p.all('SELECT group_id, key, data FROM plans ORDER BY key')).map((r) => [r.group_id, r.key, r.data]), [[g, 'here.report', '{"text":"theirs"}'], [g, 'here.tell', '{"off":true}']]);
  assert.deepEqual(JSON.parse(await exportGroup(p.db, g)).plans[1], { plan: 'wildfire', part: 'here.tell', off: true });
  await assert.rejects(p.engine.setPlan(g, 'wildfire', 'role.own', { steps: ['x'.repeat(7000)] }), /too long/);
  await assert.rejects(p.engine.setPlan(g, 'wildfire', 'Not A Key', { off: true }));
});

// ------------------------------------------------------------- in an emergency
test('every moment of every plan has its place in the emergency screens', () => {
  for (const p of PLANS) for (const s of sidesFor(p.sides, 'home')) for (const m of s.moments) {
    const at = Object.entries(TREE).filter(([, n]) => n.kind === 'action' && n.moment?.plan === p.id && n.moment.id === m.id);
    assert.ok(at.length > 0, `${p.id} ${m.id}`);
    for (const next of m.then ?? []) {
      assert.ok(s.moments.some((x) => x.id === next), `${p.id} ${m.id} leads to ${next}`);
      const title = s.moments.find((x) => x.id === next)!.title;
      for (const [id, n] of at) assert.ok(n.kind === 'action' && n.links?.some((l) => l.label === title), `${id} offers ${title}`);
    }
  }
});
test('who is here changes the list, and nothing said hides nothing', () => {
  const jobs = fire.moments.find((m) => m.id === 'alert')!.home.jobs;
  assert.deepEqual(companyIn(jobs), ['children', 'pets', 'livestock', 'help']);
  assert.equal(jobsNow(jobs, null).length, jobs.length);
  const kids = keysOf(jobsNow(jobs, ['children']));
  assert.ok(kids.includes('kidswith') && !kids.includes('pickup') && !kids.includes('pets'));
  // Children who are somewhere else are not forgotten.
  const alone = keysOf(jobsNow(jobs, []));
  assert.ok(alone.includes('pickup') && alone.includes('kidswith') && !alone.includes('help'));
  // Nothing that keeps people safe, and nothing that applies to everyone, ever goes away.
  for (const p of PLANS) for (const s of p.sides) for (const m of s.moments) for (const here of [[], ...COMPANY.map((c) => [c])]) {
    const left = keysOf(jobsNow(m.home.jobs, here));
    for (const j of m.home.jobs) if (j.fixed || !COMPANY.some((c) => c === j.only)) assert.ok(left.includes(j.key), `${m.id} ${j.key}`);
  }
});
test('a short list grows as jobs are ticked, and never moves what is on screen', () => {
  const l = ['a', 'b', 'c', 'd', 'e', 'f'].map((key) => ({ key }));
  const with_ = (...done: string[]) => keysOf(upNext(l, (k) => done.includes(k))).join('');
  assert.deepEqual([with_(), with_('b'), with_('a', 'b'), with_('f')], ['abcd', 'abcdef', 'abcdef', 'abcd']);
});

const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const all = async (...ps: Phone[]) => { for (let i = 0; i < 2; i++) for (const p of ps) await p.sync(); };
async function join(host: Phone, gid: string, other: Phone) {
  const inv = await host.engine.invite(gid, { inPerson: true });
  await host.sync();
  const id = await other.engine.acceptPayload(decodeInvite((await host.engine.invitePayload(inv))!)!, true);
  await all(other, host, other);
  return id;
}
const planOn = async (p: Phone, gid: string) => Object.fromEntries((await p.all('SELECT key, data FROM plans WHERE group_id = ? ORDER BY key', gid)).map((r) => [r.key, JSON.parse(r.data)]));

test('in a family, two people change a plan offline and both keep both changes', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const ga = await a.group('Us', 'Family');
  const gb = await join(a, ga, b);
  a.net.on = b.net.on = false;
  await a.engine.setPlan(ga, 'wildfire', 'here.report', { off: true });
  await b.engine.setPlan(gb, 'wildfire', 'here.ownabc', { text: 'Open the gate' });
  await b.engine.setPlan('', 'wildfire', 'here.tell', { off: true });
  a.net.on = b.net.on = true;
  await all(a, b);
  const want = { 'here.ownabc': { text: 'Open the gate' }, 'here.report': { off: true } };
  assert.deepEqual(await planOn(a, ga), want);
  assert.deepEqual(await planOn(b, gb), want);
  // Someone who left: whoever joins later still gets what they wrote.
  await b.engine.leave(gb);
  await all(b, a);
  const c = await phone('Cy');
  const gc = await join(a, ga, c);
  await all(a, c);
  assert.deepEqual(await planOn(c, gc), want);
});

test('in a neighbourhood only an organizer can change the plan, whatever a phone sends', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const ga = await a.group('Street');
  const gb = await join(a, ga, b);
  await a.engine.setPlan(ga, 'wildfire', 'role.traffic', { off: true });
  await all(a, b);
  assert.deepEqual(await planOn(b, gb), { 'role.traffic': { off: true } });
  await assert.rejects(b.engine.setPlan(gb, 'wildfire', 'role.lead', { off: true }), /Only organizers/);
  // A changed app that takes the street for a family sends it anyway.
  await b.db.runAsync("UPDATE groups SET kind = 'Family' WHERE id = ?", gb);
  await b.engine.setPlan(gb, 'wildfire', 'role.lead', { off: true });
  await all(b, a);
  assert.ok(await b.one("SELECT 1 FROM published WHERE key = 'plan|wildfire|role.lead'"), 'it was sent');
  assert.deepEqual(await planOn(a, ga), { 'role.traffic': { off: true } });
});

const YEAR = 365 * 86400_000;
const owner = (x: Partial<GapOwner>): GapOwner => ({ id: '', name: 'My home', side: 'home', mine: true, basics: [], fit: {}, changes: {}, practised: { 'wildfire.wildfire': 10 * YEAR }, ...x });
const basic = (key: string, value: string, count?: number) => ({ key, title: key, value, href: `/${key}`, count });

test('checking for gaps names what is missing, and is quiet when nothing is', () => {
  const now = 10 * YEAR;
  const keys = (...o: GapOwner[]) => gaps(o, now).map((g) => g.key);
  const full = [basic('meet', 'The mailboxes'), basic('far', 'Grandma’s'), basic('contact', 'Aunt May'), basic('ways', 'Highway, or Forest road', 2), basic('pickup', 'Sam or Lee')];
  assert.deepEqual(keys(owner({ basics: full, fit: { children: true } })), []);
  assert.deepEqual(keys(owner({ basics: full.map((b) => ({ ...b, value: '' })), fit: { children: true } })), ['meet', 'far', 'contact', 'ways', 'pickup']);
  assert.deepEqual(keys(owner({ basics: [basic('ways', 'Highway', 1), basic('pickup', 'Sam')], fit: { pets: true } })), ['ways', 'pickup']);
  assert.deepEqual(keys(owner({ basics: [basic('pickup', '')], fit: {} })), [], 'nothing about pickup for a home that did not say it has children or pets');
  assert.deepEqual(keys(owner({ practised: {} })), ['practice']);
  assert.deepEqual(keys(owner({ practised: { 'child.child': 8 * YEAR } })), ['practice']);
});

test('a neighbourhood hears about a missing lead, and is asked about equipment without saying where it is', () => {
  const hood = owner({ id: 'h', name: 'Maple Street', side: 'hood', mine: false, changes: { wildfire: { 'role.lead': { off: true }, 'role.ownhose': { title: 'Hose', gear: 'Key under the pot' } } } });
  const found = gaps([hood], 10 * YEAR);
  assert.deepEqual(found.map((g) => [g.key, !!g.talk]), [['lead.wildfire', false], ['gear', true]]);
  assert.doesNotMatch(JSON.stringify(found), /under the pot/);
});

test('two meeting places are only worth a word when they really differ', () => {
  const at = (home: string, hood: string) => gaps([owner({ basics: [basic('meet', home)] }), owner({ id: 'h', name: 'Maple Street', side: 'hood', mine: false, basics: [basic('meet', hood)] })], 10 * YEAR).length;
  assert.equal(at('the mailboxes', 'The Mailboxes'), 0);
  assert.equal(at('Mailboxes', 'The hall, The mailboxes'), 0);
  assert.equal(at('Our driveway', 'The hall'), 1);
  assert.equal(at('', 'The hall'), 1, 'only the missing place, not a clash');
});

test('one name is told apart from two', () => {
  for (const v of ['Sam', 'Aunt May 250 555 0100', 'Sandy Orwell']) assert.ok(oneName(v), v);
  for (const v of ['', 'Sam, Lee', 'Sam or Lee', 'Sam & Lee', 'Sam then Lee']) assert.ok(!oneName(v), v);
});

test('a plan counts as practised only by who did it, and only to the end', () => {
  const [home, hood] = [{ id: '', mine: true }, { id: 'h', mine: false }];
  const last = SCENARIOS.find((s) => s.id === 'fire')!.moments.length - 1;
  const drills = [{ group: null, scenario: 'outage', at: 5 }, { group: 'h', scenario: 'fire', at: 7, moment: last }, { group: 'h', scenario: 'child', at: 8, moment: 0 }, { group: 'h', scenario: 'wildfire', at: 3 }, { group: 'h', scenario: 'outage', at: 9e15 }, { group: 'h', scenario: 'one from later', at: 6 }, { group: 'h', scenario: 'wildfire', at: NaN }];
  assert.deepEqual(practisedAt(home, drills, 100), { 'cyber.down': 5 });
  assert.deepEqual(practisedAt(hood, drills, 100), { 'wildfire.wildfire': 7 });
});

test('a practice follows the plan, and what nobody had is named only once the list was used', () => {
  const fire = SCENARIOS.find((s) => s.id === 'fire')!;
  assert.deepEqual(fire.moments.map((_m, i) => practiceAt(fire, i)?.moment.id), ['here', 'here', 'order', 'out']);
  assert.equal(practiceAt(SCENARIOS.find((s) => s.id === 'quake')!, 0)!.moment.id, 'check');
  const seen = [{ key: 'a' }, { key: 'b' }, { key: 'a' }];
  assert.deepEqual(leftOver(seen, () => false), []);
  assert.deepEqual(leftOver(seen, (k) => k === 'a'), [{ key: 'b' }]);
});

test('every kind of group someone can start has plans, and practices that fit', () => {
  for (const k of KINDS.filter((x) => !x.hidden)) {
    const who = sideOf(k.as?.kind ?? k.kind);
    assert.ok(who, k.kind);
    for (const p of PLANS) assert.ok(sidesFor(p.sides, who).length, `${k.kind} ${p.id}`);
    assert.ok(practicesFor(who).some((s) => s.plan), k.kind);
  }
  assert.equal(sideOf('Something newer'), null);
  assert.equal(sideOf('toString'), null);
  assert.ok(practicesFor('kin').some((s) => s.id === 'away') && !practicesFor('home').some((s) => s.id === 'away'));
  assert.ok(!practicesFor('kin').some((s) => s.id === 'fire'));
});

test('an Order leaves no group any roles, and every group has a job there that cannot be changed', () => {
  for (const [plan, id] of [['wildfire', 'order'], ['flood', 'go']]) {
    const order = PLANS.find((p) => p.id === plan)!.sides[0].moments.find((m) => m.id === id)!;
    for (const w of WHO.filter((x) => partOf(order, x).jobs.length)) {
      assert.equal(partOf(order, w).roles, undefined, `${plan} ${w}`);
      if (w !== 'home') assert.ok(partOf(order, w).jobs[0].fixed, `${plan} ${w}`);
    }
  }
});

test('each kind of group has its own roles, with the lead first, and can change them', () => {
  for (const p of PLANS) for (const w of WHO) for (const s of sidesFor(p.sides, w)) {
    const { shown } = ourRoles(s, roleOf, {}, {}, w);
    for (const m of s.moments) assert.deepEqual(keysOf(rolesAt(m, shown, w)), partOf(m, w).roles ?? [], `${w} ${p.id} ${m.id}`);
    if (shown.length) assert.equal(shown[0].key, 'lead', `${w} ${p.id}`);
    if (w === 'home' || w === 'kin') assert.equal(shown.length, 0);
  }
  const hacked = sidesFor(PLANS.find((p) => p.id === 'cyber')!.sides, 'work').find((s) => s.id === 'hacked')!;
  assert.ok(!keysOf(ourRoles(hacked, roleOf, { 'role.computers': { off: true } }, {}, 'work').shown).includes('computers'));
});

test('the basics of other groups come from their own setup and places', () => {
  const of = (side: 'kin' | 'area' | 'work' | 'civic', rows = {}) => Object.fromEntries(basics({ id: 'g', name: 'G', side, mine: false }, { answers: { plan: { meet: 'Home' } }, places: [{ type: 'meet', what: 'Hall' }, { type: 'shelter', what: 'School' }], rows }).map((b) => [b.key, b.value]));
  assert.deepEqual(of('kin', { 'checkin.wait': { v: 'Two hours' } }), { wait: 'Two hours', meet: 'Hall' });
  assert.equal(of('kin', { 'agree.wait': { v: 'A day' } }).wait, 'A day');
  assert.deepEqual(of('area', { 'news.board': { v: 'At the store' } }), { meet: 'Hall', board: 'At the store' });
  assert.deepEqual(of('work', { 'elsewhere.place': { v: 'The library' } }), { meet: 'Hall', elsewhere: 'The library' });
  assert.deepEqual(of('civic'), { centres: 'Hall, School' });
});
