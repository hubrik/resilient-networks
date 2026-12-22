// The organizers' room: what is written there must stay between the organizers who were let in.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fromB64, openMessage } from '../src/lib/core/crypto.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const opts = { skip: haveServer ? false : 'needs a local Supabase: npm run test:server' };
const SECRET = 'Rose at number 12 needs oxygen';
const rounds = async (...ps: Phone[]) => { for (let i = 0; i < 3; i++) for (const p of ps) await p.sync(); };
const local = async (p: Phone) => (await p.one("SELECT id FROM groups WHERE room_of IS NULL"))!.id as string;
const roomOf = (p: Phone) => p.one('SELECT * FROM groups WHERE room_of IS NOT NULL');
const said = async (p: Phone, kind = 'person') => (await p.all('SELECT data FROM items WHERE kind = ? AND removed = 0 ORDER BY at', kind)).map((r) => JSON.parse(r.data).what);
/** As the server's owner, past every rule. */
const psql = (sql: string) => execFileSync('psql', [process.env.TEST_SUPABASE_DB ?? '', '-v', 'ON_ERROR_STOP=1', '-Atqc', sql], { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();

/** Ana and Ben organize, Cy is a member. Ana opened the room and let Ben in. */
async function street(kind = 'Neighbourhood') {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const g = await a.group('Elm', kind);
  const pay = decodeInvite((await a.engine.invitePayload(await a.engine.invite(g)))!)!;
  await a.sync();
  for (const p of [b, c]) await p.engine.acceptPayload(pay, false);
  await rounds(b, c, a);
  const [ua, ub, uc] = [await a.uid(), await b.uid(), await c.uid()];
  await a.engine.makeOrganizer(g, ub);
  await rounds(a, b, c);
  const room = await a.engine.openRoom(g);
  const remote = (await roomOf(a))!.remote_id as string;
  return { a, b, c, g, room, remote, ua, ub, uc, parent: (await a.one('SELECT remote_id FROM groups WHERE id = ?', g))!.remote_id as string };
}
/** Everything a member's own account can get from the server about a room. */
async function reach(p: Phone, remote: string) {
  const of = async (t: string, col = 'group_id') => (await p.sb.from(t).select('*').eq(col, remote)).data?.length ?? 0;
  return [await of('groups', 'id'), await of('group_members'), await of('group_keys'), await of('envelopes'), await of('invites')];
}
/** Whether any key on this phone opens anything in the room, given every envelope there. */
async function opens(p: Phone, remote: string) {
  const rows = JSON.parse(psql(`select coalesce(json_agg(json_build_object('s', e.sender, 'i', e.id, 'e', e.epoch, 'b', e.body, 'k', p.sign_pub)), '[]') from public.envelopes e join public.profiles p on p.id = e.sender where group_id = '${remote}'`)) as { s: string; i: string; e: number; b: string; k: string }[];
  assert.ok(rows.length > 0, 'there is something to try');
  const keys = await p.all<{ key: string }>('SELECT key FROM group_keys');
  return rows.filter((r) => keys.some((k) => openMessage(fromB64(k.key), r.k, { group: remote, epoch: r.e, sender: r.s, id: r.i }, r.b))).length;
}

test("an ordinary member's phone cannot open anything from the organizers' room", opts, async () => {
  for (const kind of ['Neighbourhood', 'City or region']) {
    const { a, b, c, g, room, remote, ub, uc, parent } = await street(kind);
    await a.engine.saveItem(room, 'person', { what: SECRET });
    await a.engine.letIntoRoom(g, ub);
    await rounds(a, b, c);
    assert.deepEqual(await said(b), [SECRET], 'the other organizer reads it');
    await b.engine.saveItem((await roomOf(b))!.id, 'page', { what: 'Ask the hall about keys' });
    await rounds(b, a, c);
    assert.deepEqual(await said(a, 'page'), ['Ask the hall about keys']);

    // Nothing arrives at Cy's phone, the server gives them nothing when asked, and no key they hold fits.
    assert.equal(await roomOf(c), null);
    assert.deepEqual([await said(c), await said(c, 'page')], [[], []]);
    assert.deepEqual(await reach(c, remote), [0, 0, 0, 0, 0]);
    assert.equal(await opens(c, remote), 0);
    assert.ok((await opens(b, remote)) > 1, 'the same check does open it for an organizer');
    // Nor can they get in.
    for (const [fn, args] of [
      ['add_to_room', { rid: remote, uid: uc }], ['create_room', { gid: parent, rid: crypto.randomUUID(), p_meta: 'x', p_wrapped: 'x' }],
      ['make_organizer', { gid: remote, uid: uc }], ['approve_member', { gid: remote, uid: uc }], ['rotate_key', { gid: remote, new_epoch: 2, p_meta: 'x', p_wraps: [] }],
    ] as const) assert.ok((await c.sb.rpc(fn, args)).error, fn);
    assert.ok((await c.sb.from('envelopes').insert({ group_id: remote, sender: uc, id: crypto.randomUUID(), epoch: 1, body: 'x' })).error);
    // An organizer in the room cannot let a member in either, by adding or by inviting.
    assert.ok((await a.sb.rpc('add_to_room', { rid: remote, uid: uc })).error);
    assert.ok((await a.sb.rpc('create_invite', { p_id: crypto.randomUUID(), gid: remote, p_token_hash: 'a'.repeat(64), p_code_hash: null, p_sealed: null, p_epoch: 1, p_label: null, p_approval: false, p_max_uses: null, p_expires: new Date(Date.now() + 1e6).toISOString() })).error);
    await assert.rejects(a.engine.letIntoRoom(g, uc));
    // What is for the room is never sent to the group, even by mistake or by a changed app.
    await assert.rejects(a.engine.saveItem(g, 'person', { what: SECRET }));
    await a.db.runAsync("INSERT INTO items (id, group_id, kind, data, at) VALUES (?, ?, 'person', ?, ?)", crypto.randomUUID(), g, JSON.stringify({ what: 'By a changed app' }), Date.now());
    await rounds(a, c);
    assert.deepEqual(await said(c), []);
  }
});

test('a server that lies about who is an organizer still gets no key to the room', opts, async () => {
  const { a, b, c, g, room, remote, ub, uc, parent } = await street();
  await a.engine.letIntoRoom(g, ub);
  await a.engine.saveItem(room, 'person', { what: SECRET });
  await rounds(a, b);
  psql(`update public.group_members set role = 'organizer' where group_id = '${parent}' and user_id = '${uc}'; insert into public.group_members (group_id, user_id, role) values ('${remote}', '${uc}', 'organizer')`);
  await rounds(a, b, c, a, b, c);
  assert.equal(await opens(c, remote), 0);
  assert.deepEqual(await said(c), []);
  assert.equal(psql(`select count(*) from public.group_keys where group_id = '${remote}' and recipient = '${uc}'`), '0');
});

test('someone who stops being an organizer is out of the room, and what comes later stays closed to them', opts, async () => {
  for (const how of ['steps down', 'leaves', 'is removed'] as const) {
    const { a, b, c, g, room, remote, ub, uc, parent } = await street();
    await a.engine.letIntoRoom(g, ub);
    await a.engine.saveItem(room, 'page', { what: 'From before' });
    await rounds(a, b);
    await b.engine.saveItem((await roomOf(b))!.id, 'page', { what: 'Written by Ben' });
    await rounds(b, a);
    const kept = await b.all('SELECT * FROM group_keys');
    if (how === 'steps down') await b.engine.stepDown(await local(b));
    else if (how === 'leaves') await b.engine.leave(await local(b));
    else await a.engine.removeMember(g, ub, false);
    await rounds(b, a);
    assert.equal(await roomOf(b), null, how);
    assert.deepEqual([await said(b, 'page'), await b.all('SELECT * FROM group_keys WHERE remote_id = ?', remote)], [[], []], `${how}: the phone forgets it`);
    assert.deepEqual(await reach(b, remote), [0, 0, 0, 0, 0]);

    await a.engine.saveItem(room, 'person', { what: SECRET });
    await rounds(a, b);
    // Even with the keys they had, kept by a changed app.
    for (const k of kept) await b.db.runAsync('INSERT OR REPLACE INTO group_keys (remote_id, epoch, key) VALUES (?, ?, ?)', k.remote_id, k.epoch, k.key);
    const fresh = Number(psql(`select count(*) from public.envelopes where group_id = '${remote}' and epoch > 1`));
    assert.ok(fresh > 0, 'the room has a new key');
    assert.equal(await opens(b, remote), Number(psql(`select count(*) from public.envelopes where group_id = '${remote}' and epoch = 1`)));

    // The server lists them again. The words that once let them in no longer count.
    if (how === 'steps down') {
      psql(`update public.group_members set role = 'organizer' where group_id = '${parent}' and user_id in ('${ub}', '${uc}'); insert into public.group_members (group_id, user_id, role) values ('${remote}', '${ub}', 'organizer')`);
      await rounds(a);
      await a.engine.letIntoRoom(g, uc);
      await a.db.runAsync('UPDATE groups SET cursor = 0');
      await rounds(a, c, a, c);
      assert.deepEqual(await said(c), [SECRET], 'someone let in later reads everything');
      assert.deepEqual((await said(c, 'page')).sort(), ['From before', 'Written by Ben'], 'also from someone who has left');
      assert.equal(psql(`select count(*) from public.group_keys where group_id = '${remote}' and recipient = '${ub}'`), '0');
    }
  }
});

test('old words for someone who has left the room do not get them its new key', opts, async () => {
  const { a, b, c, g, room, remote, ub, uc, parent } = await street();
  await a.engine.makeOrganizer(g, uc);
  await rounds(a, c);
  for (const u of [ub, uc]) await a.engine.letIntoRoom(g, u);
  await rounds(a, b, c);
  await b.engine.stepDown(await local(b));
  await rounds(b, a, c);
  await a.engine.saveItem(room, 'person', { what: SECRET });
  // The server lists Ben again, and Cy's phone reads the room from the start, with Ana's old word for Ben in it.
  psql(`update public.group_members set role = 'organizer' where group_id = '${parent}' and user_id = '${ub}'; insert into public.group_members (group_id, user_id, role) values ('${remote}', '${ub}', 'organizer')`);
  await c.db.runAsync('UPDATE groups SET cursor = 0');
  await rounds(c, a, c, b);
  assert.deepEqual(await said(c), [SECRET]);
  assert.equal(psql(`select count(*) from public.group_keys where group_id = '${remote}' and recipient = '${ub}'`), '0');
  assert.deepEqual(await said(b), []);
});

test('one room for each group, and it goes when the group goes', opts, async () => {
  const { a, b, c, g, remote } = await street();
  await assert.rejects(b.engine.openRoom(await local(b)), /already opened/);
  assert.equal(await a.engine.openRoom(g), (await roomOf(a))!.id);
  a.net.on = false;
  await assert.rejects(a.engine.openRoom(await a.group('Oak')), /connection/);
  a.net.on = true;
  await a.sync();
  // Ana leaves without letting anyone in: the room had only her.
  await a.engine.leave(g);
  await a.sync();
  assert.equal(await roomOf(a), null);
  assert.equal(psql(`select count(*) from public.groups where id = '${remote}'`), '0');
  // Ben can start again, and deleting the group takes its room with it.
  await b.sync();
  await b.engine.openRoom(await local(b));
  const second = (await roomOf(b))!.remote_id;
  for (const p of [c, b]) { await p.engine.leave(await local(p)); await p.sync(); }
  assert.equal(psql(`select count(*) from public.groups where id = '${second}'`), '0');
});

test('deleting an account takes the person out of the room', opts, async () => {
  const { a, b, g, room, remote, ub } = await street();
  await a.engine.letIntoRoom(g, ub);
  await rounds(a, b);
  assert.equal((await b.sb.rpc('delete_account')).error, null);
  await a.engine.saveItem(room, 'person', { what: SECRET });
  await rounds(a);
  assert.equal(psql(`select epoch || ' ' || (select count(*) from public.group_members where group_id = g.id) from public.groups g where id = '${remote}'`), '2 1');
});
