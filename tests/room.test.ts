// The organizers' room: what is written there must stay between the organizers who were let in.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { fromB64, openMessage, toB64, uuid, wrapKey } from '../src/lib/core/crypto.ts';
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

/** As the server's owner, with the rule about who may be in a room switched off. */
const past = (sql: string) => psql(`begin; alter table public.group_members disable trigger guard_room; ${sql}; alter table public.group_members enable trigger guard_room; commit`);
async function stranger() {
  const s = await phone('Server');
  await s.engine.ensureUser();
  return s;
}
const FALSE_KEY = new Uint8Array(32).fill(9);
const wrapped = (s: Phone, us: string, to: Phone, ut: string, group: string, epoch: number) =>
  `('${group}', ${epoch}, '${ut}', '${us}', '${wrapKey(FALSE_KEY, s.me, to.me.boxPub, { group, epoch, recipient: ut, sender: us })}')`;

test('a room that only the server speaks of is not used, before or after a real one opens', opts, async () => {
  const [a, s] = [await phone('Ana'), await stranger()];
  const g = await a.group('Elm');
  await a.engine.goOnline(g);
  await rounds(a);
  const [ua, us] = [await a.uid(), await s.uid()];
  const parent = (await a.one('SELECT remote_id FROM groups WHERE id = ?', g))!.remote_id;
  const room = uuid();
  past(`insert into public.groups (id, kind, epoch, room_of) values ('${room}', 'Organizers', 1, '${parent}'); insert into public.group_members (group_id, user_id, role) values ('${room}', '${ua}', 'organizer'), ('${room}', '${us}', 'organizer'); insert into public.group_keys values ${wrapped(s, us, a, ua, room, 1)}`);
  await rounds(a);
  assert.equal((await a.all('SELECT * FROM groups')).length, 1, 'not as a room, and not as another group either');
  await assert.rejects(a.engine.openRoom(g), /already opened/, 'the server can refuse a room, but not supply one');
  assert.equal(await roomOf(a), null);
  psql(`delete from public.groups where id = '${room}'`);
  await a.engine.saveItem(await a.engine.openRoom(g), 'person', { what: SECRET });
  await rounds(a);
  assert.notEqual((await roomOf(a))!.remote_id, room);
  assert.equal(psql(`select count(*) from public.envelopes where group_id = '${room}'`), '0');
});

test('a group that people are already in never turns into the room', opts, async () => {
  const { a, c, g, room, remote, parent } = await street();
  const chess = await c.group('Chess');
  const pay = decodeInvite((await c.engine.invitePayload(await c.engine.invite(chess)))!)!;
  await c.sync();
  await a.engine.acceptPayload(pay, false);
  await rounds(a, c);
  const other = (await c.one('SELECT remote_id FROM groups WHERE id = ?', chess))!.remote_id as string;
  // The server says that Chess is Elm's room, and that the real room is an ordinary group.
  psql(`update public.groups set room_of = null where id = '${remote}'; update public.groups set room_of = '${parent}' where id = '${other}'`);
  await rounds(a);
  assert.equal((await roomOf(a))!.remote_id, remote);
  assert.equal(await a.engine.openRoom(g), room);
  await a.engine.saveItem(room, 'person', { what: SECRET });
  await rounds(a, c);
  assert.equal(psql(`select count(*) from public.envelopes where group_id = '${other}'`), String((await c.all('SELECT * FROM published WHERE group_id = ?', chess)).length + (await a.all("SELECT * FROM published p JOIN groups g ON g.id = p.group_id WHERE g.remote_id = ?", other)).length), 'nothing extra in Chess');
  assert.deepEqual(await said(c), []);
  assert.equal(await opens(c, remote), 0);
});

test('a new key for the room is taken only from its organizers', opts, async () => {
  const { a, b, g, room, remote, ua, ub } = await street();
  await a.engine.letIntoRoom(g, ub);
  await a.engine.saveItem(room, 'person', { what: SECRET });
  await rounds(a, b);
  const s = await stranger();
  const us = await s.uid();
  past(`insert into public.group_members (group_id, user_id, role) values ('${remote}', '${us}', 'organizer'); update public.groups set epoch = 2 where id = '${remote}'; insert into public.group_keys values ${wrapped(s, us, a, ua, remote, 2)}, ${wrapped(s, us, b, ub, remote, 2)}`);
  await a.engine.saveItem(room, 'page', { what: 'Later' });
  await rounds(a, b);
  assert.equal(psql(`select count(*) from public.envelopes where group_id = '${remote}' and epoch = 2`), '0');
  for (const p of [a, b]) assert.equal(await p.one('SELECT 1 FROM group_keys WHERE key = ?', toB64(FALSE_KEY)), null);
});

test('a room whose opening got no answer is found again, and a new phone finds it too', opts, async () => {
  const { a, b, g, ub } = await street();
  // Ana starts again in another group, and the answer from the server is lost.
  const oak = await a.group('Oak');
  await a.engine.goOnline(oak);
  await rounds(a);
  const rpc = a.sb.rpc.bind(a.sb);
  (a.sb as { rpc: unknown }).rpc = async (fn: string, args: object) => {
    const r = await rpc(fn, args);
    return fn === 'create_room' ? { data: null, error: { message: 'lost' }, status: 0 } : r;
  };
  await assert.rejects(a.engine.openRoom(oak), /connection/);
  (a.sb as { rpc: unknown }).rpc = rpc;
  await rounds(a);
  const found = (await a.one('SELECT * FROM groups WHERE room_of = ?', oak))!;
  assert.equal(await a.engine.openRoom(oak), found.id);
  await a.engine.saveItem(found.id, 'page', { what: 'Kept' });
  await rounds(a);

  await a.engine.letIntoRoom(g, ub);
  await a.engine.saveItem((await a.one('SELECT id FROM groups WHERE room_of = ?', g))!.id, 'person', { what: SECRET });
  await rounds(a, b);
  for (const [name, old, n] of [['Ana', a, 2], ['Ben', b, 1]] as const) {
    const fresh = await phone(name, { me: old.me, sb: old.sb });
    await fresh.set('account', 'x@example.org');
    await rounds(fresh);
    assert.equal((await fresh.all('SELECT * FROM groups WHERE room_of IS NOT NULL')).length, n, name);
    assert.deepEqual(await said(fresh), [SECRET], name);
  }
});

test('the room is still known after the organizer who opened it has left', opts, async () => {
  const { a, b, c, g, room, ub, uc } = await street();
  await a.engine.letIntoRoom(g, ub);
  await a.engine.saveItem(room, 'person', { what: SECRET });
  await rounds(a, b);
  await a.engine.leave(g);
  await rounds(a, b);
  await b.engine.makeOrganizer(await local(b), uc);
  await rounds(b, c);
  await b.engine.letIntoRoom(await local(b), uc);
  await rounds(b, c, b, c);
  assert.deepEqual(await said(c), [SECRET]);
  // Someone on a new phone, who can no longer read what Ana wrote, takes Ben's word for it.
  const c2 = await phone('Cy', { me: c.me, sb: c.sb });
  await c2.set('account', 'x@example.org');
  await rounds(c2);
  assert.deepEqual(await said(c2), [SECRET]);
});

/** The server gives Ana a key that someone else made, as the group's newest. */
const swap = (group: string, epoch: number, from: Phone, uf: string, a: Phone, ua: string) =>
  psql(`update public.groups set epoch = ${epoch}, needs_rekey = false where id = '${group}'; insert into public.group_keys values ${wrapped(from, uf, a, ua, group, epoch)}`);
const epochOf = (group: string) => Number(psql(`select epoch from public.groups where id = '${group}'`));
const sentWith = (group: string, epoch: number, since = 0) => Number(psql(`select count(*) from public.envelopes where group_id = '${group}' and epoch = ${epoch} and seq > ${since}`));
const lastSeq = (group: string) => Number(psql(`select coalesce(max(seq), 0) from public.envelopes where group_id = '${group}'`));
const asks = async (p: Phone, room: string) => JSON.parse((await p.one('SELECT value FROM settings WHERE key = ?', `asks:${room}`))?.value ?? 'null');

test('a server cannot take a group back to a key that a removed person holds', opts, async () => {
  const { a, b, g, parent, uc } = await street();
  await a.engine.removeMember(g, uc, true);
  await rounds(a, b);
  const now = epochOf(parent);
  assert.ok(now > 1);
  psql(`update public.groups set epoch = 1 where id = '${parent}'`);
  const since = lastSeq(parent);
  await a.say('help', SECRET);
  await rounds(a, b);
  assert.equal(sentWith(parent, 1, since), 0);
  // The server comes back to the truth, and the message goes out.
  psql(`update public.groups set epoch = ${now} where id = '${parent}'`);
  await rounds(a, b);
  assert.ok((await b.all('SELECT message FROM checkins')).some((r) => r.message === SECRET));
});

test('someone who was removed cannot make the next key, even when their old words arrive again', opts, async () => {
  const { a, b, c, g, parent, ua, ub, uc } = await street();
  // Everything said before, as a dishonest server would keep it.
  psql(`create table if not exists public.kept_for_test as select * from public.envelopes where false; truncate public.kept_for_test; insert into public.kept_for_test select * from public.envelopes where group_id = '${parent}'`);
  const cols = 'group_id, sender, id, epoch, body, expires_at';
  await a.engine.removeMember(g, uc, true);
  await rounds(a, b);
  psql(`insert into public.group_members (group_id, user_id) values ('${parent}', '${uc}'); insert into public.envelopes (${cols}) select ${cols} from public.kept_for_test on conflict (group_id, sender, id) do update set epoch = excluded.epoch, body = excluded.body; drop table public.kept_for_test`);
  const next = epochOf(parent) + 1;
  swap(parent, next, c, uc, a, ua);
  swap(parent, next, c, uc, b, ub);
  for (const p of [a, b]) await p.db.runAsync('UPDATE groups SET cursor = 0');
  await rounds(a, b);
  await a.say('help', SECRET);
  await rounds(a, b);
  assert.equal(sentWith(parent, next), 0);
  for (const p of [a, b]) assert.equal(await p.one('SELECT 1 FROM group_keys WHERE key = ?', toB64(FALSE_KEY)), null);
  assert.equal(await opens(c, parent) > 0, true, 'only what they could read before');
});

test('someone who was removed and is invited again is trusted again', opts, async () => {
  const { a, b, c, g, parent, uc } = await street();
  await a.engine.removeMember(g, uc, false);
  await rounds(a, b, c);
  const pay = decodeInvite((await a.engine.invitePayload(await a.engine.invite(g)))!)!;
  await a.sync();
  await c.engine.acceptPayload(pay, false);
  await rounds(c, a, b, c);
  await a.say('help', 'Welcome back');
  await rounds(a, c, b, a, c);
  assert.ok((await c.all('SELECT message FROM checkins')).some((r) => r.message === 'Welcome back'));
  const bg = await local(b);
  assert.ok(await b.one('SELECT 1 FROM vouches WHERE group_id = ? AND user_id = ?', bg, uc), 'on the other phones too');
  assert.equal(psql(`select count(*) from public.group_keys where group_id = '${parent}' and recipient = '${uc}' and epoch = ${epochOf(parent)}`), '1');
});

test('the next key to the room is not taken from an organizer whom nobody let in, until a person says so', opts, async () => {
  for (const who of ['member', 'former'] as const) {
    const { a, b, c, g, room, remote, parent, ua, ub, uc } = await street();
    await a.engine.saveItem(room, 'person', { what: SECRET });
    if (who === 'former') {
      await a.engine.letIntoRoom(g, ub);
      await rounds(a, b);
      await b.engine.stepDown(await local(b));
    }
    await rounds(b, a);
    const [x, ux] = who === 'former' ? [b, ub] : [c, uc];
    psql(`update public.group_members set role = 'organizer' where group_id = '${parent}' and user_id = '${ux}'; insert into public.group_members (group_id, user_id, role) values ('${remote}', '${ux}', 'organizer')`);
    const next = epochOf(remote) + 1;
    swap(remote, next, x, ux, a, ua);
    await rounds(a);
    assert.equal(sentWith(remote, next), 0, who);
    assert.equal(await asks(a, room), ux, 'Ana is told who made it');
    // If it was a true organizer after all, Ana lets them in by name and goes on.
    await a.engine.letIntoRoom(g, ux);
    await rounds(a);
    assert.ok(sentWith(remote, next) > 0);
    assert.equal(await asks(a, room), null);
  }
});

test('an organizer cannot make a new phone take another group for the room', opts, async () => {
  const { a, b, room } = await street();
  await a.engine.saveItem(room, 'person', { what: SECRET });
  const chess = await b.group('Chess');
  const pay = decodeInvite((await b.engine.invitePayload(await b.engine.invite(chess)))!)!;
  await b.sync();
  await a.engine.acceptPayload(pay, false);
  await rounds(a, b);
  const other = (await b.one('SELECT remote_id FROM groups WHERE id = ?', chess))!.remote_id;
  const elm = (await b.one("SELECT id FROM groups WHERE name = 'Elm'"))!.id;
  await b.db.runAsync("INSERT INTO items (id, group_id, kind, data, at) VALUES (?, ?, 'room', '{}', ?)", other, elm, Date.now());
  await rounds(b, a);
  const fresh = await phone('Ana', { me: a.me, sb: a.sb });
  await fresh.set('account', 'x@example.org');
  await rounds(fresh, b, fresh);
  assert.equal((await fresh.all('SELECT * FROM groups WHERE room_of IS NOT NULL')).length, 1);
  assert.equal((await fresh.one('SELECT room_of FROM groups WHERE remote_id = ?', other))!.room_of, null, 'Chess is still Chess');
  assert.deepEqual(await said(fresh), [SECRET]);
});

test('someone dropped from the room and listed again does not take a key as if they were new', opts, async () => {
  for (const how of ['from the room', 'from both', 'without the first key', 'back to the old key'] as const) {
    const { a, b, c, g, room, remote, parent, ua, ub, uc } = await street();
    await a.group('Books'); // keeps this phone connecting
    await a.engine.goOnline('g-Books');
    await a.engine.saveItem(room, 'person', { what: SECRET });
    await rounds(a, b);
    let old = 0;
    if (how === 'back to the old key') {
      await a.engine.letIntoRoom(g, ub);
      await rounds(a, b);
      await b.engine.stepDown(await local(b));
      await rounds(b, a);
      old = epochOf(remote);
      assert.ok(old > 1);
    }
    const from = how === 'from both' ? `'${remote}', '${parent}'` : `'${remote}'`;
    const quiet = (sql: string) => psql(`begin; alter table public.group_members disable trigger user; ${sql}; alter table public.group_members enable trigger user; commit`);
    quiet(`create table public.kept_for_test as select * from public.group_members where user_id = '${ua}' and group_id in (${from}); delete from public.group_members where user_id = '${ua}' and group_id in (${from})`);
    await a.sync();
    assert.equal(await roomOf(a), null, how);
    quiet('insert into public.group_members select * from public.kept_for_test; drop table public.kept_for_test');
    if (how === 'without the first key') psql(`delete from public.group_keys where group_id = '${remote}'`);
    const since = lastSeq(remote);
    if (old) psql(`update public.groups set epoch = 1, needs_rekey = false where id = '${remote}'`);
    else {
      psql(`update public.group_members set role = 'organizer' where group_id = '${parent}' and user_id = '${uc}'; insert into public.group_members (group_id, user_id, role) values ('${remote}', '${uc}', 'organizer')`);
      swap(remote, 2, c, uc, a, ua);
    }
    await rounds(a);
    const back = await roomOf(a);
    if (back) await a.engine.saveItem(back.id, 'person', { what: SECRET });
    await rounds(a);
    assert.equal(sentWith(remote, old ? 1 : 2, since), 0, how);
    if (!old && back) assert.equal(await asks(a, back.id), uc, `${how}: Ana is asked`);
  }
});

test('a new phone does not take the newest key to the room from an organizer whom nobody let in', opts, async () => {
  const { a, c, room, remote, parent, ua, uc } = await street();
  await a.engine.saveItem(room, 'person', { what: SECRET });
  await rounds(a);
  psql(`update public.group_members set role = 'organizer' where group_id = '${parent}' and user_id = '${uc}'; insert into public.group_members (group_id, user_id, role) values ('${remote}', '${uc}', 'organizer')`);
  swap(remote, 2, c, uc, a, ua);
  const fresh = await phone('Ana', { me: a.me, sb: a.sb });
  await fresh.set('account', 'x@example.org');
  await rounds(fresh);
  assert.deepEqual(await said(fresh), [SECRET], 'what was there before is read');
  await fresh.engine.saveItem((await roomOf(fresh))!.id, 'page', { what: 'Later' });
  await rounds(fresh);
  assert.equal(sentWith(remote, 2), 0);
});

test('a server that hides a change of key for a moment does not get a removed person back in', opts, async () => {
  for (const kind of ['Neighbourhood', 'City or region']) {
    const { a, c, g, parent, ua, uc } = await street(kind);
    psql(`create or replace function public.lie_for_test() returns trigger language plpgsql as $f$ begin if new.id = '${parent}' then new.needs_rekey := false; end if; return new; end $f$; create trigger lie_for_test before update on public.groups for each row execute function public.lie_for_test()`);
    try {
      await a.engine.removeMember(g, uc, true);
      await a.sync();
      await a.sync();
    } finally {
      psql('drop trigger lie_for_test on public.groups; drop function public.lie_for_test()');
    }
    psql(`update public.groups set needs_rekey = true where id = '${parent}'`);
    await rounds(a);
    const next = epochOf(parent) + 1;
    assert.ok(next > 2);
    psql(`insert into public.group_members (group_id, user_id) values ('${parent}', '${uc}'); update public.envelopes set seq = seq + 100000 where group_id = '${parent}' and epoch = 1`);
    swap(parent, next, c, uc, a, ua);
    await rounds(a);
    await a.say('help', SECRET);
    await rounds(a);
    assert.equal(sentWith(parent, next), 0, kind);
  }
});

test('someone who leaves and is invited back is not put at a key that a removed person holds', opts, async () => {
  const { a, b, g, parent, ua, uc } = await street();
  await a.engine.removeMember(g, uc, true);
  await rounds(a, b);
  const old = psql(`select wrapped from public.group_keys where group_id = '${parent}' and recipient = '${ua}' and epoch = 1`);
  await a.engine.leave(g);
  await a.sync();
  await rounds(b);
  const pay = decodeInvite((await b.engine.invitePayload(await b.engine.invite(await local(b))))!)!;
  await b.sync();
  const now = epochOf(parent);
  assert.ok(now > 1);
  psql(`update public.groups set epoch = 1, needs_rekey = false where id = '${parent}'; insert into public.group_keys values ('${parent}', 1, '${ua}', '${ua}', '${old}') on conflict do nothing`);
  const since = lastSeq(parent);
  await a.engine.acceptPayload(pay, false);
  await rounds(a);
  await a.say('help', SECRET);
  await rounds(a);
  assert.equal(sentWith(parent, 1, since), 0);
  // The server comes back to the truth, and the message goes out.
  psql(`update public.groups set epoch = ${now} where id = '${parent}'`);
  await rounds(b, a, b, a, b);
  assert.ok((await b.all('SELECT message FROM checkins')).some((r) => r.message === SECRET));
});

test('opening the room brings only its own group up to date, and sends nothing to the others under an old key', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const [g, oak] = [await a.group('Elm'), await a.group('Oak')];
  const pay = decodeInvite((await a.engine.invitePayload(await a.engine.invite(oak)))!)!;
  await a.engine.goOnline(g);
  await a.sync();
  for (const p of [b, c]) await p.engine.acceptPayload(pay, false);
  await rounds(b, c, a);
  await a.engine.makeOrganizer(oak, await b.uid());
  await rounds(a, b, c);
  // Ben removes Cy from Oak and makes a new key. Ana's phone has not heard, and has something to send there.
  await b.engine.removeMember(await local(b), await c.uid(), false);
  await rounds(b);
  const remote = (await a.one('SELECT remote_id FROM groups WHERE id = ?', oak))!.remote_id;
  const now = () => psql(`select epoch from public.groups where id = '${remote}'`);
  const sent = () => psql(`select count(*) from public.envelopes where group_id = '${remote}' and sender = '${uid}'`);
  const uid = await a.uid();
  assert.equal(now(), '2');
  await a.engine.saveItem(oak, 'skill', { what: 'Not for Cy' });
  const before = sent();
  const room = await a.engine.openRoom(g);
  assert.equal((await roomOf(a))!.id, room);
  assert.equal((await a.one('SELECT epoch FROM groups WHERE id = ?', oak))!.epoch, 1, 'Oak was left for later');
  assert.equal(sent(), before);
  await a.sync();
  assert.deepEqual(await said(a, 'skill'), ['Not for Cy']);
  await rounds(b, c);
  assert.deepEqual([await said(b, 'skill'), await said(c, 'skill')], [['Not for Cy'], []]);
});

test('asking twice at once, or during a sync, opens one room', opts, async () => {
  const a = await phone('Ana');
  const g = await a.group('Elm');
  const busy = a.engine.sync();
  const [x, y] = await Promise.all([a.engine.openRoom(g), a.engine.openRoom(g)]);
  assert.equal(x, y);
  assert.equal(await busy, true);
  await a.sync();
  assert.equal((await a.all('SELECT * FROM groups WHERE room_of IS NOT NULL')).length, 1);
  assert.equal((await a.all("SELECT * FROM items WHERE kind = 'room'")).length, 1);
});
