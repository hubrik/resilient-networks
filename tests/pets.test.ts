// Pets: what is sent, what stays on the phone, and that a photo fits in a message.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { migrate } from '../src/db/schema.ts';
import { exportGroup, packMove, restoreMove, type Move } from '../src/lib/core/backup.ts';
import { newIdentity, sealMessage } from '../src/lib/core/crypto.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { groupCopy, PET_FIELDS, petOf, petText, removePet, savePet, sharePet, THUMB_MAX, type PetData } from '../src/lib/core/pets.ts';
import { haveServer, nodeDb, phone, type Phone } from './helpers.ts';

const THUMB = randomBytes((THUMB_MAX / 4) * 3).toString('base64');
const MOSS: PetData = { what: 'Moss', type: 'Dog', looks: 'Black and white', call: 'Ana 250-555-0101', chip: '985112', carer: 'Jo 604-555-0102', thumb: THUMB, photo: true };
const own = async (p: Phone, id = 'moss') => JSON.parse((await p.one('SELECT data FROM items WHERE id = ?', id)).data) as PetData;
const inGroup = (p: Phone) => p.all<{ id: string; data: string; removed: number }>("SELECT id, data, removed FROM items WHERE kind = 'pet' AND group_id != ''");

test('a text has no microchip number unless asked, and never says who could take the pet in', () => {
  const t = petText([MOSS], false);
  assert.match(t, /^Moss \(dog\)\nBreed, colour and markings: Black and white\n/);
  assert.ok(!t.includes('985112') && !t.includes('Jo 604'));
  assert.ok(petText([MOSS], true).includes('985112') && !petText([MOSS], true).includes('Jo 604'));
});

test('a group gets the words and a small photo, within what the server accepts', () => {
  const size = (d: PetData) => sealMessage(new Uint8Array(32), newIdentity(), { group: 'g'.repeat(36), epoch: 1, sender: 's'.repeat(36), id: 'i'.repeat(36) },
    { t: 'item', id: 'x'.repeat(36), kind: 'pet', data: JSON.stringify(groupCopy(d)), removed: false, at: Date.now() }).length;
  const c = groupCopy({ ...MOSS, shared: { g: 'i' } });
  assert.deepEqual(Object.keys(c).sort(), ['call', 'looks', 'thumb', 'type', 'what']);
  assert.ok(size(MOSS) < 24_000);
  for (const ch of ['a', '"', 'é', '犬']) {
    const full = { ...MOSS, ...Object.fromEntries(PET_FIELDS.map((f) => [f.key, ch.repeat(f.max)])) };
    assert.ok(size(full) <= 24_000, `${ch}: ${size(full)}`);
    assert.ok(JSON.stringify(groupCopy(full)).length <= 16_000);
  }
});

test('nonsense from a changed app does not break the page', () => {
  const p = petOf({ id: '1', group_id: 'g', owner: 'x', data: { what: 5, type: {}, thumb: '"><script>', looks: 'a'.repeat(999), carer: 'Jo', shared: { a: 'b' } } });
  assert.deepEqual([p.what, p.type, p.thumb, p.looks?.length, p.carer, p.shared], ['A pet', '', undefined, 200, undefined, undefined]);
});

test('a group is brought up to date, and loses the pet when it is switched off or deleted', async () => {
  const a = await phone('Ana');
  const g = await a.group('Heddlestone');
  await savePet(a.db, a.engine, 'moss', MOSS);
  assert.equal((await inGroup(a)).length, 0, 'nothing is shared by itself');
  await sharePet(a.db, a.engine, 'moss', g, true);
  await sharePet(a.db, a.engine, 'moss', g, true);
  const { shared: _s, ...edited } = await own(a);
  await savePet(a.db, a.engine, 'moss', { ...edited, looks: 'Black, white paws' });
  let rows = await inGroup(a);
  assert.equal(rows.length, 1);
  assert.ok(rows[0].data.includes('white paws') && !rows[0].data.includes('985112') && !rows[0].data.includes('Jo 604'));
  await sharePet(a.db, a.engine, 'moss', g, false);
  assert.deepEqual((await inGroup(a)).map((r) => [r.data, r.removed]), [['{}', 1]]);
  // An organizer took it down: a later change does not put it back.
  await sharePet(a.db, a.engine, 'moss', g, true);
  await a.db.runAsync("UPDATE items SET removed = 1, data = '{}' WHERE group_id != ''");
  await savePet(a.db, a.engine, 'moss', { ...edited, looks: 'Grey' });
  assert.ok((await inGroup(a)).every((r) => r.removed));
  await sharePet(a.db, a.engine, 'moss', g, true);
  await removePet(a.db, a.engine, 'moss');
  rows = await inGroup(a);
  assert.ok(rows.every((r) => r.removed && r.data === '{}'));
  assert.equal(await a.one("SELECT id FROM items WHERE id = 'moss'"), null);
});

test("moving to a new phone keeps my pets, and reads other people's again", async () => {
  const a = await phone('Ana');
  const g = await a.group('Heddlestone');
  await a.set('userId', 'ana');
  await a.db.runAsync('UPDATE groups SET cursor = 9');
  await savePet(a.db, a.engine, 'moss', MOSS);
  await sharePet(a.db, a.engine, 'moss', g, true);
  await a.db.runAsync("INSERT INTO items (id, group_id, kind, data, owner, at) VALUES ('theirs', ?, 'pet', '{}', 'bo', 1)", g);
  assert.ok(!(await exportGroup(a.db, g)).includes('Moss'), "an organizer's copy of the group leaves pets out");
  const b = nodeDb();
  await migrate(b);
  await restoreMove(b, JSON.parse(await packMove(a.db, 'x', null)) as Move);
  const kept = await b.getAllAsync<{ id: string; data: string }>("SELECT id, data FROM items WHERE kind = 'pet'");
  assert.equal(kept.length, 2);
  assert.ok(kept.every((r) => r.id !== 'theirs' && r.data.includes(THUMB)));
  assert.equal((await b.getFirstAsync<{ cursor: number }>('SELECT cursor FROM groups'))!.cursor, 0);
});

test('a pet with its photo reaches the group, and goes when it is switched off', { skip: !haveServer }, async () => {
  const a = await phone('Ana');
  const g = await a.group('Heddlestone');
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  const b = await phone('Ben');
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  for (let i = 0; i < 2; i++) for (const p of [b, a]) await p.sync();
  await savePet(a.db, a.engine, 'moss', MOSS);
  await sharePet(a.db, a.engine, 'moss', g, true);
  await a.sync();
  await b.sync();
  const got = await inGroup(b);
  assert.equal(got.length, 1);
  assert.equal(petOf({ id: '1', group_id: 'g', owner: 'a', data: JSON.parse(got[0].data) }).thumb, THUMB);
  assert.ok(!got[0].data.includes('985112'));
  await removePet(a.db, a.engine, 'moss');
  await a.sync();
  await b.sync();
  assert.ok((await inGroup(b)).every((r) => r.removed && r.data === '{}'));
});
