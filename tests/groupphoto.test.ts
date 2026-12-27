// The photo of a group: who may set it, that it fits in a message, and that it reaches the others.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { exportGroup } from '../src/lib/core/backup.ts';
import { newIdentity, sealMessage } from '../src/lib/core/crypto.ts';
import { groupPhoto } from '../src/lib/core/groupphoto.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { THUMB_MAX } from '../src/lib/core/pets.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const PHOTO = randomBytes((THUMB_MAX / 4) * 3).toString('base64');
const kept = async (p: Phone) => (await p.all<{ data: string }>("SELECT data FROM items WHERE kind = 'face' AND removed = 0")).map((r) => groupPhoto(JSON.parse(r.data)));

test('the largest photo fits in a message, and nonsense is not shown', () => {
  const data = JSON.stringify({ photo: PHOTO });
  assert.ok(data.length <= 16_000);
  assert.ok(sealMessage(new Uint8Array(32), newIdentity(), { group: 'g'.repeat(36), epoch: 1, sender: 's'.repeat(36), id: 'i'.repeat(36) },
    { t: 'item', id: 'x'.repeat(36), kind: 'face', data, removed: false, at: Date.now() }).length <= 24_000);
  for (const bad of [null, {}, { photo: 5 }, { photo: '"><script>' }, { photo: `${PHOTO}AAAA` }]) assert.equal(groupPhoto(bad), undefined);
});

test('a group keeps one photo, only organizers change it, and an exported copy leaves it out', async () => {
  const a = await phone('Ana');
  const g = await a.group('Heddlestone');
  await a.engine.setGroupPhoto(g, 'AAAA');
  await a.engine.saveItem(g, 'face', { photo: 'BBBB' });
  await a.engine.setGroupPhoto(g, PHOTO);
  assert.deepEqual(await kept(a), [PHOTO]);
  assert.ok(!(await exportGroup(a.db, g)).includes(PHOTO));
  await a.engine.setGroupPhoto(g, null);
  assert.deepEqual(await kept(a), []);
  await a.db.runAsync("UPDATE groups SET state = 'active', role = 'member' WHERE id = ?", g);
  await assert.rejects(a.engine.setGroupPhoto(g, PHOTO), /organizers/);
});

test('members get the photo, and lose it when it is removed', { skip: !haveServer }, async () => {
  const a = await phone('Ana');
  const g = await a.group('Heddlestone');
  await a.engine.setGroupPhoto(g, PHOTO);
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  const b = await phone('Ben');
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  for (let i = 0; i < 2; i++) for (const p of [b, a]) await p.sync();
  assert.deepEqual(await kept(b), [PHOTO]);
  // A changed app cannot get around the rule: Ana's phone refuses a photo from a member.
  const theirs = await b.one("SELECT id FROM groups");
  await b.engine.saveItem(theirs.id, 'face', { photo: 'AAAA' });
  await b.sync();
  await a.sync();
  assert.deepEqual(await kept(a), [PHOTO]);
  await a.engine.setGroupPhoto(g, null);
  await a.sync();
  await b.sync();
  assert.ok(!(await kept(b)).includes(PHOTO));
});
