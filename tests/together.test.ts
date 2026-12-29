// Timed check-ins, location and the things a group keeps together.
import assert from 'node:assert/strict';
import test from 'node:test';
import { exportData, packMove } from '../src/lib/core/backup.ts';
import { drillAnswers, groupReady, openDrill, roundReady } from '../src/lib/core/together.ts';
import { exportGroup } from '../src/lib/core/backup.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const HOUR = 3600_000;
async function three(kind = 'Neighbourhood') {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const g = await a.group('Heddlestone', kind);
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  const payload = decodeInvite((await a.engine.invitePayload(inv))!)!;
  const ids: string[] = [];
  for (const o of [b, c]) ids.push(await o.engine.acceptPayload(payload, true));
  await all(a, b, c);
  return { a, b, c, g, ids };
}
const all = async (...ps: Phone[]) => { for (let i = 0; i < 2; i++) for (const p of ps) await p.sync(); };
const items = async (p: Phone, kind: string) =>
  (await p.all('SELECT * FROM items WHERE kind = ? AND removed = 0 ORDER BY at', kind)).map((i) => ({ ...i, data: JSON.parse(i.data) }));

test('a timed check-in reaches other phones before it is due, and ending it does too', opts, async () => {
  const { a, b, c, ids } = await three();
  const due = Date.now() + HOUR;
  await b.engine.startTimer(due, 'Driving to Castlegar');
  await all(b, a, c);
  for (const p of [a, c]) {
    const t = await p.one('SELECT * FROM timers');
    assert.deepEqual([t.due, t.note, t.done, t.user_id], [due, 'Driving to Castlegar', 0, await b.uid()]);
  }
  const mine = async () => JSON.parse((await b.one("SELECT value FROM settings WHERE key = 'timer'"))!.value).at as number;
  const seen = async () => (await b.all('SELECT user_id FROM timer_seen WHERE at >= ?', await mine())).map((r) => r.user_id).sort();
  await b.sync();
  assert.deepEqual(await seen(), [await a.uid(), await c.uid()].sort(), 'Ben can see whose phones have it');
  await b.engine.startTimer(due + HOUR, 'Later');
  await all(b, a);
  await b.sync();
  assert.deepEqual(await seen(), [await a.uid()], 'an old receipt does not count for a changed timer');
  await b.engine.endTimer();
  await all(b, a);
  assert.equal((await a.one('SELECT done FROM timers'))!.done, 1);
  // Turning check-ins off for a group counts as ending it there, and turning them on again restores it.
  await b.engine.startTimer(due, 'Again');
  await all(b, a);
  assert.equal((await a.one('SELECT done FROM timers'))!.done, 0);
  await b.db.runAsync('UPDATE groups SET share_status = 0 WHERE id = ?', ids[0]);
  await all(b, a);
  assert.equal((await a.one('SELECT done FROM timers'))!.done, 1);
  await b.db.runAsync('UPDATE groups SET share_status = 1 WHERE id = ?', ids[0]);
  await all(b, a);
  assert.equal((await a.one('SELECT done FROM timers'))!.done, 0);
});

test('location is sent only where it was turned on, no more precisely than chosen, and can be taken back', opts, async () => {
  const { a, b, ids } = await three();
  await b.engine.setLocation({ lat: 49.491234, lon: -117.291234 });
  await all(b, a);
  assert.equal(await a.one('SELECT * FROM locations'), null, 'off unless turned on');
  await b.engine.shareLocation(ids[0], 1);
  await all(b, a);
  let l = await a.one('SELECT * FROM locations');
  assert.deepEqual([l.lat, l.lon, l.exact], [49.49, -117.29, 0]);
  await b.engine.shareLocation(ids[0], 2);
  await all(b, a);
  l = await a.one('SELECT * FROM locations');
  assert.deepEqual([l.lat, l.lon, l.exact], [49.491234, -117.291234, 1]);
  await b.engine.shareLocation(ids[0], 0);
  await all(b, a);
  assert.equal((await a.one('SELECT lat FROM locations'))!.lat, null, 'turning it off takes it back');
  await b.engine.shareLocation(ids[0], 2);
  await all(b, a);
  assert.equal((await a.one('SELECT lat FROM locations'))!.lat, 49.491234);
  await b.engine.setLocation(null);
  await all(b, a);
  assert.equal((await a.one('SELECT lat FROM locations'))!.lat, null, 'so does closing the emergency');
});

test('a location disappears from every phone after three days', opts, async () => {
  const { a, b, ids } = await three();
  await b.engine.shareLocation(ids[0], 2);
  await b.engine.setLocation({ lat: 49, lon: -117 });
  await all(b, a);
  assert.equal((await a.all('SELECT * FROM locations')).length, 1);
  a.clock.skew = 73 * HOUR;
  await a.sync();
  assert.equal((await a.all('SELECT * FROM locations')).length, 0);
});

test('shared lists: people edit their own offers, everyone keeps the pantry, organizers set meetings', opts, async () => {
  const { a, b, c, g, ids } = await three();
  const skill = await b.engine.saveItem(ids[0], 'skill', { what: 'Chainsaw' });
  const rice = await b.engine.saveItem(ids[0], 'pantry', { what: 'Rice', qty: '10 kg' });
  const meet = await a.engine.saveItem(g, 'meeting', { what: 'First get-together', when: Date.now() + HOUR });
  await b.engine.saveItem(ids[0], 'meeting', { what: 'Not an organizer' });
  await all(b, a, c);
  assert.deepEqual((await items(c, 'skill')).map((i) => [i.data.what, i.owner]), [['Chainsaw', await b.uid()]]);
  assert.deepEqual((await items(c, 'meeting')).map((i) => i.id), [meet]);

  // Someone else's skill cannot be rewritten, even by a phone that tries. The pantry can.
  await c.engine.saveItem(ids[1], 'skill', { what: 'Changed by Cy' }, skill);
  await c.engine.saveItem(ids[1], 'pantry', { what: 'Rice', qty: '8 kg' }, rice);
  await all(c, a, b);
  assert.equal((await items(a, 'skill'))[0].data.what, 'Chainsaw');
  assert.equal((await items(b, 'skill'))[0].data.what, 'Chainsaw');
  assert.equal((await items(b, 'pantry'))[0].data.qty, '8 kg');

  await c.engine.removeItem(meet); // not an organizer
  await a.engine.removeItem(skill); // an organizer may take something down
  await all(c, a, b);
  assert.equal((await items(b, 'skill')).length, 0);
  assert.equal((await items(b, 'meeting')).length, 2, 'the real one, and the one only on this phone');
});

test('someone who joins later sees the lists, and leaving removes them from the phone', opts, async () => {
  const { a, b, g, ids } = await three();
  await b.engine.saveItem(ids[0], 'need', { what: 'A ride to town' });
  await all(b, a);
  const d = await phone('Dee');
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  const id = await d.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  await all(d, a, b, d);
  assert.equal((await items(d, 'need')).length, 1);
  await d.engine.leave(id);
  assert.equal((await d.all('SELECT * FROM items')).length, 0);
});

test('things kept only on this phone are never sent, and documents are not put in an export or a move', async () => {
  const p = await phone('Ana');
  const doc = await p.engine.saveItem('', 'doc', { what: 'Passport' });
  await p.engine.saveItem('', 'kit', { what: 'Water', expires: Date.now() });
  await p.db.runAsync('INSERT INTO files (id, type, data) VALUES (?, ?, ?)', doc, 'image/jpeg', 'SECRETPHOTO');
  assert.ok(!(await exportData(p.db)).includes('SECRETPHOTO'));
  const move = await packMove(p.db, 'x', null);
  assert.ok(!move.includes('SECRETPHOTO') && !move.includes('Passport') && move.includes('Water'));
  await p.engine.removeItem(doc);
  assert.equal((await p.all('SELECT * FROM files')).length, 0);
});

test('upgrading turns off location sharing that an older version had switched on by itself', async () => {
  const { nodeDb } = await import('./helpers.ts');
  const { migrate } = await import('../src/db/schema.ts');
  const db = nodeDb();
  await migrate(db);
  for (const t of ['items', 'timers', 'timer_seen', 'locations', 'files', 'vouches', 'relay', 'setup', 'plans', 'invite_uses']) await db.execAsync(`DROP TABLE ${t}`);
  await db.runAsync("INSERT INTO groups (id, name, kind, created_at, share_location) VALUES ('g', 'Street', 'Neighbourhood', 1, 1)");
  await db.execAsync("ALTER TABLE members DROP COLUMN organizer_until");
  await db.execAsync("ALTER TABLE groups DROP COLUMN room_of");
  for (const c of ['name', 'approval']) await db.execAsync(`ALTER TABLE invites DROP COLUMN ${c}`);
  await db.execAsync("ALTER TABLE people DROP COLUMN member_user");
  await db.execAsync('PRAGMA user_version = 5');
  await migrate(db);
  assert.equal((await db.getFirstAsync<{ share_location: number }>('SELECT share_location FROM groups'))!.share_location, 0);
});

test('a practice runs on every phone, and answers given offline arrive later', opts, async () => {
  const { a, b, c, g, ids } = await three();
  const started = Date.now();
  const drill = (moment: number, ended = false) => ({ what: 'Wildfire evacuation', scenario: 'wildfire', moment, started, ended });
  const id = await a.engine.saveItem(g, 'drill', drill(0));
  await all(a, b, c);
  const rows = async (p: Phone) => (await p.all("SELECT * FROM items WHERE removed = 0 AND kind IN ('drill', 'drillin')")).map((i) => ({ ...i, data: JSON.parse(i.data) })) as any[];
  assert.equal(openDrill(await rows(b), ids[0], Date.now())?.id, id);
  b.net.on = false;
  const mine = await b.engine.saveItem(ids[0], 'drillin', { drill: id, status: 'help' });
  await b.engine.saveItem(ids[0], 'drillin', { drill: id, status: 'safe' }, mine);
  await c.engine.saveItem(ids[1], 'drillin', { drill: id, status: 'help' });
  await all(b, c, a);
  assert.deepEqual(drillAnswers(await rows(a), id), { [await c.uid()]: 'help' });
  b.net.on = true;
  await all(b, a);
  assert.deepEqual(drillAnswers(await rows(a), id), { [await c.uid()]: 'help', [await b.uid()]: 'safe' });
  assert.equal((await a.all('SELECT * FROM checkins')).length, 0, 'a practice answer is never a real check-in');
  // Only an organizer can run or end one, or write to everyone.
  await b.engine.saveItem(ids[0], 'drill', drill(3, true), id);
  await b.engine.saveItem(ids[0], 'notice', { what: 'Evacuate now!' });
  await all(b, a, c);
  assert.equal(openDrill(await rows(c), ids[1], Date.now())?.data.moment, 0);
  assert.equal((await items(c, 'notice')).length, 0);
  await a.engine.saveItem(g, 'drill', drill(3, true), id);
  await a.engine.saveItem(g, 'notice', { what: 'Potluck on Friday' });
  await all(a, c);
  assert.equal(openDrill(await rows(c), ids[1], Date.now()), undefined);
  assert.equal((await items(c, 'notice'))[0].data.what, 'Potluck on Friday');
});

test('a forgotten practice ends by itself, and readiness never shows one person', () => {
  const d = { id: 'd', group_id: 'g', kind: 'drill', owner: 'x', at: 1, data: { scenario: 'quake', moment: 0, started: 1000, ended: false } };
  assert.ok(openDrill([d], 'g', 2000));
  assert.equal(openDrill([d], 'g', 1000 + 7 * HOUR), undefined);
  assert.equal(openDrill([d], 'other', 2000), undefined);
  const r = (owner: string, pct: number, at = 1) => ({ id: owner + at, group_id: 'g', kind: 'ready', owner, at, data: { pct } });
  assert.deepEqual(groupReady([r('a', 100), r('b', 0)]), { people: 2, pct: null });
  assert.deepEqual(groupReady([r('a', 100), r('b', 0), r('', 50), r('b', 60, 2)]), { people: 3, pct: 70 });
  assert.deepEqual([roundReady(3 / 7), roundReady(0), roundReady(1)], [40, 0, 100]);
});

test('everyone sees what organizers did, nobody can rewrite it, and a group can be exported', opts, async () => {
  const { a, b, c, g, ids } = await three();
  const bens = await b.engine.saveItem(ids[0], 'skill', { what: 'Rude words' });
  await b.engine.saveItem(ids[0], 'need', { what: 'Private need' });
  await a.engine.savePaper(g, { name: 'Dot', phone: '250 555 0100', buddy: '', note: 'private note' });
  await all(b, a);
  await a.engine.removeItem(bens);
  await a.engine.makeOrganizer(g, await b.uid());
  await all(a, a, b, c);
  const said = async (p: Phone) => (await items(p, 'log')).map((i) => i.data.what).sort();
  const want = ['Added Dot, who has no smartphone', 'Made Ben an organizer', 'Took down something another person posted'];
  assert.deepEqual(await said(a), want);
  assert.deepEqual(await said(c), want);
  // Neither the organizer who wrote it, nor another one, can change it.
  const [entry] = await items(a, 'log');
  await a.engine.removeItem(entry.id);
  await a.engine.saveItem(g, 'log', { what: 'Nothing happened' }, entry.id);
  await b.engine.saveItem(ids[0], 'log', { what: 'Nothing happened' }, entry.id);
  // A member cannot write one.
  await c.engine.saveItem(ids[1], 'log', { what: 'Cy did it' });
  await all(a, b, c);
  assert.deepEqual((await said(c)).filter((x) => x !== 'Cy did it'), want);
  assert.ok(!(await said(b)).includes('Cy did it'));
  await a.engine.removeMember(g, await c.uid(), true);
  await all(a, a, b);
  assert.ok((await said(b)).includes('Removed Cy and blocked them from joining again'));
  const out = await exportGroup(a.db, g);
  assert.deepEqual(JSON.parse(out).members.map((m: any) => m.name).sort(), ['Ana', 'Ben']);
  assert.match(out, /250 555 0100/);
  assert.doesNotMatch(out, /Private need|private note|Rude words/);
});

test("organizers share the group's meeting places; nobody else can add or move one", opts, async () => {
  const { a, b, c, g, ids } = await three();
  const hall = await a.engine.saveItem(g, 'place', { what: 'Community hall', type: 'meet', lat: 49.4928, lon: -117.2948 });
  await b.engine.saveItem(ids[0], 'place', { what: 'Over here instead', type: 'meet', lat: 49, lon: -117 });
  await b.engine.saveItem(ids[0], 'place', { what: 'Community hall', type: 'meet', lat: 49, lon: -117 }, hall);
  await all(a, b, a, c);
  const seen = await items(c, 'place');
  assert.deepEqual(seen.map((i) => [i.data.what, i.data.lat]), [['Community hall', 49.4928]]);
  // An organizer can move it, even when the phone that saved it has a clock that is ahead.
  await a.db.runAsync("UPDATE items SET at = at + 600000 WHERE id = ?", hall);
  await all(a, c);
  await a.engine.saveItem(g, 'place', { ...(await items(a, 'place'))[0].data, lat: 49.4931 }, hall);
  await all(a, c);
  assert.deepEqual((await items(c, 'place')).map((i) => [i.data.what, i.data.lat]), [['Community hall', 49.4931]]);
  // Places kept only on this phone go nowhere.
  await c.engine.saveItem('', 'place', { what: 'My sister', type: 'meet', lat: 49.3, lon: -117.6 });
  await all(c, a);
  assert.equal((await items(a, 'place')).length, 1);
  // Where someone lives goes to a family, never to a larger group.
  await assert.rejects(a.engine.saveItem(g, 'place', { what: 'Home', type: 'home', lat: 49.3, lon: -117.6 }));
  await a.engine.saveItem('', 'place', { what: 'Home', type: 'home', lat: 49.3, lon: -117.6 });
  await all(a, c);
  assert.deepEqual((await items(c, 'place')).map((i) => i.data.what).sort(), ['Community hall', 'My sister']);
});
