import assert from 'node:assert/strict';
import test from 'node:test';
import { couldBe, isFinished, joinEntries, whoJoined } from '../src/db/connected.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

type Any = any;
const byHand = (p: Phone, id: string, name: string, more: Record<string, string | number> = {}) => {
  const row: Record<string, string | number> = { id, name, role: 'Friend', circle: 'family', ...more };
  return p.db.runAsync(`INSERT INTO people (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`, ...Object.values(row));
};
const scan = async (a: Phone, b: Phone) => {
  const inv = await a.engine.newConnection();
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  return inv;
};

test('someone added by hand and then connected becomes one entry, with its own details', async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  await byHand(b, 'p1', 'Ana Lee', { phone: '250 555 0100', no_phone: 1, status: 'safe', status_at: 5 });
  await byHand(b, 'p2', 'Ana');
  await byHand(b, 'p3', 'Fire hall', { circle: 'resources' });
  await scan(a, b);
  const c = (await b.one('SELECT id, remote_user FROM people WHERE remote_user IS NOT NULL'))!;
  assert.equal((await b.all('SELECT * FROM people')).length, 4, 'nobody is matched by name');
  assert.deepEqual((await couldBe(b.db as Any, c.id)).map((p) => p.id), ['p2', 'p1']);
  assert.equal(await isFinished(b.db as Any, c.id), false, 'neither phone has been online');
  await b.db.runAsync("UPDATE people SET status = 'help', status_at = 9 WHERE id = ?", c.id);
  await b.db.runAsync("INSERT INTO files (id, type, data) VALUES (?, 'image/jpeg', 'new')", `person:${c.id}`);

  assert.equal(await joinEntries(b.db as Any, c.id, 'p1'), true);
  const p = (await b.one("SELECT * FROM people WHERE id = 'p1'"))!;
  assert.deepEqual([p.name, p.phone, p.role, p.remote_user, p.no_phone, p.status, p.status_at], ['Ana Lee', '250 555 0100', 'Friend', c.remote_user, 0, 'help', 9]);
  assert.equal(await b.one('SELECT id FROM people WHERE id = ?', c.id), null);
  assert.deepEqual((await b.all('SELECT id FROM files')).map((f) => f.id), ['person:p1']);
  assert.deepEqual(await couldBe(b.db as Any, 'p1'), [], 'not asked again');
  assert.equal(await joinEntries(b.db as Any, c.id, 'p2'), false, 'the second tap does nothing');
});

test('someone connected already is never joined to another connection, and keeps their own photo', async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  await scan(a, b);
  await scan(c, b);
  const [x, y] = await b.all('SELECT id FROM people ORDER BY name');
  assert.equal(await joinEntries(b.db as Any, x.id, y.id), false);
  assert.equal((await b.all('SELECT id FROM people')).length, 2);
  await byHand(b, 'p1', 'Ana');
  await b.db.runAsync("INSERT INTO files (id, type, data) VALUES (?, 'image/jpeg', 'new'), ('person:p1', 'image/jpeg', 'mine')", `person:${x.id}`);
  await joinEntries(b.db as Any, x.id, 'p1');
  assert.deepEqual((await b.all('SELECT id, data FROM files')).map((f) => ({ ...f })), [{ id: 'person:p1', data: 'mine' }]);
});

test('the phone that shows the code learns who connected, and one entry is enough from then on', { skip: haveServer ? false : 'no local Supabase configured' }, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  await byHand(a, 'p1', 'Benjamin');
  const inv = await scan(a, b);
  assert.equal(await whoJoined(a.db as Any, inv), null);
  for (const p of [a, b, a]) await p.sync();
  const who = (await whoJoined(a.db as Any, inv))!;
  assert.equal((await a.one('SELECT name FROM people WHERE id = ?', who))!.name, 'Ben');
  assert.equal(await isFinished(a.db as Any, who), true);
  await joinEntries(a.db as Any, who, 'p1');
  await b.say('checkin', "I'm safe.");
  await b.sync();
  await a.sync();
  assert.deepEqual((await a.all('SELECT name, status FROM people')).map((p) => ({ ...p })), [{ name: 'Benjamin', status: 'safe' }]);
  assert.equal(await whoJoined(a.db as Any, inv), 'p1');
});
