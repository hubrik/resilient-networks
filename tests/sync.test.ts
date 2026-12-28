// Several simulated phones against a real (local) Supabase.
// Run with npm run test:server; skipped when no local server is configured.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { fromB64, newIdentity, safetyPictures, sealMessage, toB64, unwrapKey, uuid, wrapKey } from '../src/lib/core/crypto.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const DB_URL = process.env.TEST_SUPABASE_DB ?? '';
const sql = (q: string) => execFileSync('psql', [DB_URL, '-Atc', q], { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const remote = async (p: Phone, g: string) => (await p.one('SELECT remote_id FROM groups WHERE id = ?', g))!.remote_id as string;
const localId = async (p: Phone, rid: string) => (await p.one('SELECT id FROM groups WHERE remote_id = ?', rid))?.id as string;
const saveFor = (p: Phone, rid: string, epoch: number, key: Uint8Array) => p.db.runAsync('INSERT OR REPLACE INTO group_keys (remote_id, epoch, key) VALUES (?, ?, ?)', rid, epoch, toB64(key));
const rounds = async (...ps: Phone[]) => { for (let i = 0; i < 2; i++) for (const p of ps) await p.sync(); };

/** `host` invites everyone by QR; returns each phone's local group id. */
async function together(host: Phone, others: Phone[], kind = 'Neighbourhood') {
  const g = await host.group('Heddlestone', kind);
  const inv = await host.engine.invite(g, { inPerson: true });
  await host.sync();
  const payload = decodeInvite((await host.engine.invitePayload(inv))!)!;
  for (const o of others) await o.engine.acceptPayload(payload, true);
  await rounds(...others, host);
  await rounds(...others);
  const rid = await remote(host, g);
  return { g, rid, ids: await Promise.all(others.map((o) => localId(o, rid))), inv, payload };
}

test('a scanned invitation works with both phones offline, then check-ins arrive', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  a.net.on = b.net.on = false;
  const g = await a.group('Heddlestone');
  const inv = await a.engine.invite(g, { inPerson: true });
  const id = await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  assert.equal((await b.one('SELECT name, state FROM groups WHERE id = ?', id))!.name, 'Heddlestone', 'named before any connection');
  await b.say('help', 'I need help at the bridge');
  await b.sync();
  a.net.on = true;
  await a.sync();
  b.net.on = true;
  await b.sync();
  await a.sync();
  const c = await a.one('SELECT c.*, m.name FROM checkins c JOIN members m ON m.user_id = c.user_id AND m.group_id = c.group_id');
  assert.equal(c.status, 'help');
  assert.equal(c.message, 'I need help at the bridge');
  assert.equal(c.name, 'Ben');
  assert.equal((await a.one('SELECT verified FROM peers'))!.verified, 1, 'the inviter knows it was the person who scanned');
  assert.equal((await b.one('SELECT sent_at, done FROM outbox'))!.done, 1);
});

test('when the joiner connects first, it waits for the inviter', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  a.net.on = false;
  const g = await a.group('Late');
  const inv = await a.engine.invite(g);
  const id = await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, false);
  await b.sync();
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'joining');
  a.net.on = true;
  await a.sync();
  b.clock.skew = 11 * 60_000;
  await b.sync();
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'active');
});

test('nothing readable reaches the server', opts, async () => {
  const [a, b] = [await phone('Zebulon'), await phone('Quillfeather')];
  const { g, rid } = await together(a, [b]);
  await a.engine.setGroupInfo(g, 'Xylophone Street', 'Purposeful purpose');
  await a.engine.savePaper(g, { name: 'Grandma Wistful', phone: '2505550000', buddy: '', note: 'oxygen tank' });
  await b.say('help', 'marmalade emergency');
  await rounds(a, b);
  const dump = ['groups', 'group_members', 'group_keys', 'envelopes', 'invites', 'profiles']
    .map((t) => sql(`select coalesce(json_agg(t)::text, '') from public.${t} t`)).join('\n');
  assert.ok(dump.includes(rid));
  for (const word of ['Zebulon', 'Quillfeather', 'Xylophone', 'Purposeful', 'Wistful', '2505550000', 'oxygen', 'marmalade', '"help"'])
    assert.ok(!dump.includes(word), `the server can read "${word}"`);
  const paper = await b.one('SELECT * FROM paper');
  assert.equal(paper.name, 'Grandma Wistful');
  assert.equal(paper.note, '', 'private notes are not shared');
  assert.equal((await b.one("SELECT name FROM groups WHERE kind = 'Neighbourhood'"))!.name, 'Xylophone Street');
});

test('a removed person cannot read or write, and the key changes', opts, async () => {
  const [a, b, x] = [await phone('Ana'), await phone('Ben'), await phone('Mal')];
  const { g, rid, ids } = await together(a, [b, x]);
  const oldKey = (await x.one('SELECT key FROM group_keys WHERE remote_id = ?', rid))!.key;
  await a.engine.removeMember(g, await x.uid(), true);
  await a.sync();
  await b.sync();
  assert.equal((await a.one('SELECT epoch FROM groups WHERE id = ?', g))!.epoch, 2);
  await b.say('checkin', 'safe');
  await rounds(b, a);
  assert.equal((await a.all('SELECT * FROM checkins')).length, 1);
  assert.deepEqual((await x.sb.from('envelopes').select('id').eq('group_id', rid)).data, []);
  assert.deepEqual((await x.sb.from('groups').select('id')).data, []);
  const uid = await x.uid();
  const id = uuid();
  const body = sealMessage(Buffer.from(oldKey, 'base64url'), x.me, { group: rid, epoch: 2, sender: uid, id }, { t: 'checkin' });
  assert.ok((await x.sb.from('envelopes').insert({ group_id: rid, sender: uid, id, epoch: 2, body })).error, 'cannot write');
  await x.sync();
  assert.equal((await x.one('SELECT state FROM groups WHERE id = ?', ids[1]))!.state, 'left');
  assert.equal((await x.all('SELECT * FROM group_keys')).length, 0);
  // and a fresh invitation does not let them back in
  const inv = await a.engine.invite(g);
  await a.sync();
  const again = await x.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, false);
  await x.sync();
  assert.notEqual((await x.one('SELECT state FROM groups WHERE id = ?', again))!.state, 'active');
});

test('writing with an old key is refused, then sent again with the new one', opts, async () => {
  const [a, b, x] = [await phone('Ana'), await phone('Ben'), await phone('Leaver')];
  const { g, ids } = await together(a, [b, x]);
  b.net.on = false;
  await b.say('help', 'written offline');
  await x.engine.leave(ids[1]);
  await x.sync();
  await a.sync();
  assert.equal((await a.one('SELECT epoch FROM groups WHERE id = ?', g))!.epoch, 2);
  b.net.on = true;
  await b.sync();
  await a.sync();
  assert.equal((await a.one('SELECT message FROM checkins'))!.message, 'written offline');
});

test('invitations expire, can be cancelled, and single-use ones work once', opts, async () => {
  const a = await phone('Ana');
  const g = await a.group('Once');
  const accept = async (inv: string) => {
    const p = await phone('Someone');
    const id = await p.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, false);
    await p.sync();
    return p.one('SELECT g.state, o.error FROM groups g LEFT JOIN ops o ON o.group_id = g.id WHERE g.id = ?', id);
  };
  const single = await a.engine.invite(g, { single: true });
  await a.sync();
  assert.equal((await accept(single)).state, 'active');
  assert.match((await accept(single)).error, /already been used/);
  const cancelled = await a.engine.invite(g);
  await a.sync();
  await a.engine.cancelInvite(cancelled);
  await a.sync();
  assert.match((await accept(cancelled)).error, /cancelled/);
  const old = await a.engine.invite(g);
  await a.sync();
  sql(`update public.invites set expires_at = now() - interval '1 minute' where id = '${old}'`);
  assert.match((await accept(old)).error, /expired/);
});

test('short codes: preview, key from another member, and a limit on guessing', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const g = await a.group('Coded');
  const inv = await a.engine.invite(g, { code: true });
  await a.sync();
  const code = (await a.one('SELECT code FROM invites WHERE id = ?', inv))!.code;
  const seen = await b.engine.previewCode(code.toLowerCase());
  assert.equal(seen.label, 'Coded');
  assert.equal(seen.members, 1);
  const id = await b.engine.acceptCode(code, seen);
  await b.sync();
  assert.equal((await b.all('SELECT * FROM group_keys')).length, 0, 'a short code is too weak to carry the key');
  await a.sync();
  await b.say('checkin', 'made it');
  await b.sync();
  await a.sync();
  assert.equal((await a.one('SELECT message FROM checkins'))!.message, 'made it');
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'active');
  assert.equal((await a.one('SELECT name FROM members WHERE user_id = ?', await b.uid()))!.name, 'Ben');

  const x = await phone('Guesser');
  for (let i = 0; i < 10; i++) await assert.rejects(x.engine.previewCode(`AAAA-AAA${i}`), /No live invitation/);
  await assert.rejects(x.engine.previewCode(code), /Too many tries/, 'even the right code is refused after ten wrong ones');
});

test('approval: a pending person sees nothing until an organizer says yes', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const g = await a.group('Careful');
  const inv = await a.engine.invite(g, { approval: true });
  await a.sync();
  const id = await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, false);
  await b.sync();
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'pending');
  assert.equal((await b.all('SELECT * FROM group_keys')).length, 0);
  assert.deepEqual((await b.sb.from('envelopes').select('id')).data, []);
  await b.sync();
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'pending', 'still waiting, not treated as removed');
  await a.sync();
  const m = await a.one("SELECT * FROM members WHERE status = 'pending'");
  assert.equal(m.name, 'Ben');
  assert.ok((await b.sb.rpc('approve_member', { gid: await remote(a, g), uid: await b.uid() })).error, 'cannot approve yourself');
  // Without a connection the yes is kept, and a second one does not double it.
  a.net.on = false;
  assert.equal(await a.engine.approve(g, m.user_id), 'later');
  assert.equal(await a.engine.approve(g, m.user_id), 'later');
  assert.equal((await a.all("SELECT * FROM ops WHERE kind = 'approve'")).length, 1);
  a.net.on = true;
  // With one it is done, and shows on this phone, by the time it says so. Also while a sync is under way.
  const busy = a.engine.sync();
  assert.equal(await a.engine.approve(g, m.user_id), 'added');
  assert.equal(await busy, true);
  assert.equal((await a.one('SELECT status FROM members WHERE user_id = ?', m.user_id))!.status, 'active');
  await b.sync();
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'active');
  assert.equal((await b.all('SELECT * FROM group_keys')).length, 1);
});

test('approval: says so when it could not be done', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const g = await a.group('Careful');
  const inv = await a.engine.invite(g, { approval: true });
  await a.sync();
  const pay = decodeInvite((await a.engine.invitePayload(inv))!)!;
  const id = await b.engine.acceptPayload(pay, false);
  await c.engine.acceptPayload(pay, false);
  await rounds(b, c, a);
  await b.engine.leave(id);
  await b.sync();
  await assert.rejects(a.engine.approve(g, await b.uid()), /no longer asking/);
  // Refused by the server: nothing is left behind, so it can be tried again.
  const rpc = a.sb.rpc.bind(a.sb);
  a.sb.rpc = ((fn: string, args: object) => (fn === 'approve_member' ? Promise.resolve({ data: null, error: { message: 'not an organizer' }, status: 400 }) : rpc(fn, args))) as never;
  await assert.rejects(a.engine.approve(g, await c.uid()), /did not work/);
  assert.equal((await a.all("SELECT * FROM ops WHERE kind = 'approve'")).length, 0);
  a.sb.rpc = rpc as never;
  assert.equal(await a.engine.approve(g, await c.uid()), 'added');
});

test('person to person: both get each other, and ending it ends it for both', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const inv = await a.engine.newConnection();
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  assert.equal((await b.one('SELECT name FROM people'))!.name, 'Ana', 'added offline, straight from the code');
  await rounds(a, b);
  await a.sync();
  assert.equal((await a.one('SELECT name FROM people'))!.name, 'Ben');
  await b.say('checkin', "I'm safe.");
  await b.sync();
  await a.sync();
  assert.equal((await a.one('SELECT status FROM people'))!.status, 'safe');
  assert.deepEqual(safetyPictures(a.me.signPub, b.me.signPub), safetyPictures(b.me.signPub, (await b.one('SELECT sign_pub FROM peers'))!.sign_pub));
  await b.engine.disconnect(await a.uid());
  await b.sync();
  await a.sync();
  await a.sync();
  assert.equal((await a.all('SELECT * FROM groups')).length, 0);
  assert.equal((await a.all('SELECT * FROM people')).length, 1, 'the contact stays on the phone');
});

test('roll call, helpers and paper members reach everyone; only organizers can start one', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { g, ids } = await together(a, [b]);
  const pid = await a.engine.savePaper(g, { name: 'Mr. Lee', phone: '', buddy: await b.uid(), note: '' });
  const rc = await a.engine.startRollcall(g);
  await a.engine.assign(rc, pid, await b.uid());
  await a.sync();
  await b.sync();
  assert.equal((await b.one('SELECT id FROM rollcalls WHERE ended = 0'))!.id, rc);
  assert.equal((await b.one('SELECT helper FROM assigns'))!.helper, await b.uid());
  await b.engine.setPaperStatus(pid, 'safe');
  await b.engine.startRollcall(ids[0]); // a member's own phone should not offer this; others must ignore it
  await b.sync();
  await a.sync();
  assert.equal((await a.one('SELECT status FROM paper'))!.status, 'safe');
  assert.equal((await a.all('SELECT * FROM rollcalls')).length, 1);
  await a.engine.endRollcall(rc);
  await a.sync();
  await b.sync();
  assert.equal((await b.one('SELECT ended FROM rollcalls WHERE id = ?', rc))!.ended, 1);
});

test('opening Emergency never hides "I need help" or a fresh "I\'m safe"', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  await together(a, [b]);
  const MIN = 60_000;
  const T = Date.now() - 300 * MIN;
  const seen = async () => (await a.one('SELECT status FROM checkins WHERE user_id = ?', await b.uid()))!.status;
  const say = async (kind: 'checkin' | 'help' | 'auto', minutes: number) => {
    await b.say(kind, kind, T + minutes * MIN);
    await b.sync();
    await a.sync();
    return seen();
  };
  assert.equal(await say('auto', 0), 'auto');
  assert.equal(await say('help', 1), 'help');
  assert.equal(await say('auto', 200), 'help');
  assert.equal(await say('checkin', 201), 'safe');
  assert.equal(await say('auto', 210), 'safe');
  assert.equal(await say('auto', 280), 'auto', 'an hour later it is news again');
  assert.equal(await say('help', 270), 'help', 'an answer that arrives late still counts');
});

test('household plan: offline edits on two phones settle the same way on both', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { g, ids } = await together(a, [b], 'Family');
  const answer = (p: Phone, step: string, key: string, v: unknown, at: number) =>
    p.db.runAsync("INSERT OR REPLACE INTO answers (step, key, value, at, by) VALUES (?, ?, ?, ?, '')", step, key, JSON.stringify(v), at);
  const T = Date.now() - 60_000;
  await answer(a, 'plan', 'meet', 'The big tree', T);
  await answer(a, 'org-map', 'area', 'my street notes', T);
  await a.sync();
  await b.sync();
  assert.equal((await b.all('SELECT * FROM answers')).length, 0, 'nothing is shared until it is turned on');
  await a.engine.setHousehold(g, true);
  await a.sync();
  await b.sync();
  assert.equal((await b.all('SELECT * FROM answers')).length, 0, 'and nothing is accepted until the other phone turns it on');
  await b.engine.setHousehold(ids[0], true);
  await b.sync();
  assert.deepEqual((await b.all('SELECT step, value FROM answers')).map((r) => ({ ...r })), [{ step: 'plan', value: '"The big tree"' }]);
  await answer(a, 'plan', 'meet', 'older edit', T + 1000);
  await answer(b, 'plan', 'meet', 'newer edit', T + 2000);
  await answer(a, 'kit', 'k0', true, T + 1000);
  await rounds(b, a);
  await b.sync();
  for (const p of [a, b]) {
    assert.equal((await p.one("SELECT value FROM answers WHERE key = 'meet'"))!.value, '"newer edit"');
    assert.equal((await p.one("SELECT value FROM answers WHERE key = 'k0'"))!.value, 'true');
  }
  await a.engine.setHousehold(g, false);
  await a.sync();
  // Left: the name, Ana's word that Ben (whom she invited) is in the group, and her sealed note of whom she trusts.
  assert.equal(Number(sql(`select count(*) from public.envelopes where sender = '${await a.uid()}'`)), 3, 'only the name, the vouch and the note to self are left');
});

test('sharing choices are kept on the phone: a group set to "no status" gets none', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { ids } = await together(a, [b]);
  await b.db.runAsync('UPDATE groups SET share_status = 0 WHERE id = ?', ids[0]);
  await b.say('help', 'private');
  await rounds(b, a);
  assert.equal((await a.all('SELECT * FROM checkins')).length, 0);
});

test('an old check-in is never sent as if it were new', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  await b.say('help', 'last week', Date.now() - 7 * 86400_000);
  await together(a, [b]);
  assert.equal((await a.all('SELECT * FROM checkins')).length, 0);
  assert.equal((await b.one('SELECT via FROM outbox'))!.via, 'expired');
});

test('regional groups: members hear from organizers but do not see each other', opts, async () => {
  const [a, b, x] = [await phone('RDCK'), await phone('Ben'), await phone('Cam')];
  await together(a, [b, x], 'City or region');
  await a.say('checkin', 'All clear');
  await b.say('help', 'need sandbags');
  await rounds(a, b, x);
  await a.sync();
  assert.deepEqual((await x.all('SELECT message FROM checkins')).map((r) => r.message), ['All clear']);
  assert.equal((await x.all('SELECT * FROM members')).length, 2);
  assert.equal((await a.all('SELECT * FROM checkins')).length, 2);
});

test('if the server swaps someone\'s keys, nothing is shared with the new ones until accepted', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { g, rid } = await together(a, [b]);
  const evil = await phone('Evil');
  sql(`update public.profiles set sign_pub = '${evil.me.signPub}', box_pub = '${evil.me.boxPub}' where id = '${await b.uid()}'`);
  await a.engine.setGroupInfo(g, 'Heddlestone', 'new key please');
  await rounds(a);
  assert.equal((await a.one('SELECT new_sign FROM peers'))!.new_sign, evil.me.signPub, 'the change is noticed');
  const uid = await b.uid();
  const wrap = (r: string) => sql(`select wrapped from public.group_keys where epoch = 2 and recipient = '${r}'`);
  const open = () => unwrapKey(evil.me, a.me.signPub, { group: rid, epoch: 2, recipient: uid, sender: aid }, wrap(uid) || '.');
  const aid = await a.uid();
  assert.equal(open(), null, 'the swapped key opens nothing');
  // even after asking for the key again
  sql(`delete from public.group_keys where recipient = '${uid}'`);
  await a.sync();
  assert.equal(wrap(uid), '');
  await a.engine.acceptNewKeys(uid);
  await a.sync();
  assert.ok(open(), 'accepted by the person, so now it is shared');
});

test('a member who vouches with false keys cannot hide another person, or lock them out', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const { g, rid } = await together(a, [b, c]);
  const [ub, uc] = [await b.uid(), await c.uid()];
  const x = newIdentity();
  const lie = async (user: string, epoch: number) => {
    const key = fromB64((await c.one('SELECT key FROM group_keys WHERE remote_id = ? AND epoch = ?', rid, epoch))!.key);
    const id = uuid();
    const body = sealMessage(key, c.me, { group: rid, epoch, sender: uc, id }, { t: 'vouch', user, sign: x.signPub, box: x.boxPub, at: 1 });
    assert.equal((await c.sb.from('envelopes').insert({ group_id: rid, sender: uc, id, epoch, body })).error, null);
  };
  await lie(ub, 1);
  await a.sync();
  await b.say('help', 'trapped');
  await rounds(b, a);
  assert.equal((await a.one('SELECT message FROM checkins WHERE user_id = ?', ub))!.message, 'trapped');
  assert.equal((await a.one('SELECT new_sign FROM peers WHERE user_id = ?', ub))!.new_sign, null, 'no false “new phone”');
  await a.engine.setGroupInfo(g, 'Heddlestone', 'new key');
  await rounds(a, b);
  assert.ok(await b.one('SELECT 1 FROM group_keys WHERE epoch = 2'), 'Ben still gets the next key');

  // The same lie about someone whose keys no phone has yet, before they join.
  const d = await phone('Dee');
  await d.engine.ensureUser();
  await rounds(c);
  await lie(await d.uid(), 2);
  await rounds(a, b);
  const pay = decodeInvite((await a.engine.invitePayload(await a.engine.invite(g)))!)!;
  await a.sync();
  await d.engine.acceptPayload(pay, false);
  await d.say('help', 'also trapped');
  await rounds(d, a, b, d, a, b);
  for (const p of [a, b]) assert.equal((await p.one('SELECT message FROM checkins WHERE user_id = ?', await d.uid()))?.message, 'also trapped', p.name);
  // Ben never checked Dee himself. He can still pass a key on to her, because Ana's true word took the lie's place.
  assert.equal((await b.one('SELECT sign_pub FROM vouches WHERE user_id = ?', await d.uid()))!.sign_pub, d.me.signPub);

  // A phone that was fooled before this was fixed recovers by itself.
  await a.db.runAsync('UPDATE peers SET new_sign = ?, new_box = ? WHERE user_id = ?', x.signPub, x.boxPub, ub);
  await b.say('help', 'still trapped');
  await rounds(b, a);
  assert.equal((await a.one('SELECT message FROM checkins WHERE user_id = ?', ub))!.message, 'still trapped');
});

test('if the server adds someone to a group, no phone hands them the key', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { g, rid } = await together(a, [b]);
  const evil = await phone('Evil');
  await evil.engine.ensureUser();
  const eid = await evil.uid();
  sql(`insert into public.group_members (group_id, user_id, role, status) values ('${rid}', '${eid}', 'member', 'active')`);
  await rounds(a, b);
  const keys = () => Number(sql(`select count(*) from public.group_keys where group_id = '${rid}' and recipient = '${eid}'`));
  assert.equal(keys(), 0, 'listed by the server, but nobody vouched for them');
  await a.engine.setGroupInfo(g, 'Heddlestone', 'new key please');
  await rounds(a, b);
  assert.equal(keys(), 0, 'not even with a new key');
  assert.ok(Number(sql(`select count(*) from public.group_keys where group_id = '${rid}' and recipient = '${await b.uid()}' and epoch = 2`)), 'Ben still gets it');
});

test('recovery: the same account and words on a new phone get the groups back', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { rid } = await together(a, [b]);
  await a.say('checkin', 'safe at home');
  await a.sync();
  const b2 = await phone('Ben', { me: b.me, sb: b.sb });
  await b2.set('account', 'ben@example.org');
  await b2.sync();
  assert.equal((await b2.one('SELECT name FROM groups WHERE remote_id = ?', rid))!.name, 'Heddlestone');
  assert.equal((await b2.one('SELECT message FROM checkins'))!.message, 'safe at home');
});

test('a group key from someone only the server vouches for is not used', opts, async () => {
  const [a, b, s] = [await phone('Ana'), await phone('Ben'), await phone('Server')];
  const { g, rid } = await together(a, [b]);
  await s.engine.ensureUser();
  const [ua, ub, us] = [await a.uid(), await b.uid(), await s.uid()];
  const key = new Uint8Array(32).fill(7);
  const wrap = (to: string, box: string) => `('${rid}', 2, '${to}', '${us}', '${wrapKey(key, s.me, box, { group: rid, epoch: 2, recipient: to, sender: us })}')`;
  sql(`insert into public.group_members (group_id, user_id, role) values ('${rid}', '${us}', 'organizer'); update public.groups set epoch = 2 where id = '${rid}'; insert into public.group_keys values ${wrap(ua, a.me.boxPub)}, ${wrap(ub, b.me.boxPub)}`);
  await a.say('help', 'my leg is broken');
  await rounds(a, b);
  assert.equal(sql(`select count(*) from public.envelopes where group_id = '${rid}' and epoch = 2`), '0', 'nothing is written with it');
  assert.equal((await a.one("SELECT done FROM outbox WHERE kind = 'help'"))!.done, 0, 'the message waits on the phone');
  // The server also writes with its key. That does not help it: only people Ana already trusts count.
  await saveFor(s, rid, 2, key);
  const id = uuid();
  const body = sealMessage(key, s.me, { group: rid, epoch: 2, sender: us, id }, { t: 'profile', name: 'Friend', box: s.me.boxPub, at: 1 });
  assert.equal((await s.sb.from('envelopes').insert({ group_id: rid, sender: us, id, epoch: 2, body })).error, null);
  await rounds(a, b);
  assert.equal((await a.all('SELECT * FROM group_keys WHERE epoch = 2')).length, 0);
  // The next honest key works, and the message goes out.
  await a.engine.setGroupInfo(g, 'Heddlestone', 'new key');
  await rounds(a, b);
  assert.equal((await b.one("SELECT message FROM checkins WHERE status = 'help'"))!.message, 'my leg is broken');
});

test('a first key still arrives by short code, after approval, and from someone who is not the inviter', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const { g, rid } = await together(a, [b]);
  const ub = await b.uid();
  await a.engine.makeOrganizer(g, ub);
  await rounds(a, b);
  const bg = await localId(b, rid);
  // Ana invites with approval. Her phone meets Cy, then goes dark. Ben changes the key, says yes, and passes the key on.
  const inv = await a.engine.invite(g, { approval: true });
  await a.sync();
  await c.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, false);
  await c.sync();
  await rounds(a, b);
  await b.engine.approve(bg, await c.uid());
  await rounds(b, c);
  assert.equal(sql(`select sender from public.group_keys where group_id = '${rid}' and recipient = '${await c.uid()}'`), ub);
  assert.ok(await c.one('SELECT 1 FROM group_keys'), 'from Ben, whom Cy does not know: Ana has written with it');
  await c.say('checkin', 'hello');
  await rounds(c, b);
  assert.equal((await b.one("SELECT message FROM checkins WHERE message = 'hello'"))!.message, 'hello');

  // With a new key that Ana has not used yet, it waits for her, and then arrives.
  const d = await phone('Dee');
  const inv2 = await a.engine.invite(g, { approval: true });
  await a.sync();
  await d.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv2))!)!, false);
  await d.sync();
  await rounds(a, b);
  await b.engine.setGroupInfo(bg, 'Heddlestone', 'new key');
  await b.engine.approve(bg, await d.uid());
  await rounds(b, d);
  assert.equal((await d.all('SELECT * FROM group_keys')).length, 0);
  await rounds(a, d);
  assert.equal((await d.one('SELECT purpose FROM groups'))!.purpose, 'new key');

  // A member who races to give a newcomer a false key does not lock them out.
  const e = await phone('Eve');
  const inv3 = await a.engine.invite(g, { code: true });
  await a.sync();
  const code = (await a.one('SELECT code FROM invites WHERE id = ?', inv3))!.code;
  await e.engine.acceptCode(code, await e.engine.previewCode(code));
  await e.sync();
  const [uc, ue] = [await c.uid(), await e.uid()];
  const epoch = Number(sql(`select epoch from public.groups where id = '${rid}'`));
  const w = wrapKey(new Uint8Array(32).fill(3), c.me, e.me.boxPub, { group: rid, epoch, recipient: ue, sender: uc });
  assert.equal((await c.sb.rpc('share_key', { gid: rid, p_epoch: epoch, p_wraps: [{ user: ue, wrapped: w }] })).error, null);
  await rounds(e, a, e);
  assert.equal((await e.one('SELECT purpose FROM groups'))!.purpose, 'new key');
});

test('recovery: a new phone finds every key it had, and still refuses a false one', opts, async () => {
  const [a, b, c, s] = [await phone('Ana'), await phone('Ben'), await phone('Cy'), await phone('Server')];
  const { g, rid } = await together(a, [b, c]);
  await c.say('checkin', 'before the change');
  await rounds(c, a, b);
  c.net.on = false; // what Cy wrote stays under the old key
  await a.engine.setGroupInfo(g, 'Heddlestone', 'second key');
  await rounds(a, b);
  await a.engine.setGroupInfo(g, 'Heddlestone', 'third key'); // Ben's phone is lost before it sees this one
  await rounds(a);
  await s.engine.ensureUser();
  const [ub, us] = [await b.uid(), await s.uid()];
  const b2 = await phone('Ben', { me: b.me, sb: b.sb });
  await b2.set('account', 'ben@example.org');
  await b2.sync();
  assert.deepEqual((await b2.all('SELECT epoch FROM group_keys ORDER BY epoch')).map((k) => k.epoch), [1, 2, 3]);
  assert.equal((await b2.one('SELECT purpose FROM groups'))!.purpose, 'third key');
  assert.ok(await b2.one("SELECT 1 FROM checkins WHERE message = 'before the change'"));

  // The same, with a server that puts its own key in place of the newest.
  const w = wrapKey(new Uint8Array(32).fill(7), s.me, b.me.boxPub, { group: rid, epoch: 3, recipient: ub, sender: us });
  sql(`insert into public.group_members (group_id, user_id, role) values ('${rid}', '${us}', 'organizer'); update public.group_keys set sender = '${us}', wrapped = '${w}' where group_id = '${rid}' and epoch = 3 and recipient = '${ub}'`);
  const b3 = await phone('Ben', { me: b.me, sb: b.sb });
  await b3.set('account', 'ben@example.org');
  await b3.sync();
  assert.equal(await b3.one('SELECT 1 FROM group_keys WHERE epoch = 3'), null);
  await rounds(a, b3);
  assert.equal((await b3.one('SELECT purpose FROM groups'))!.purpose, 'third key', 'Ana sends the true one again');
});

test('the last organizer leaving hands over, and deleting an account leaves the group for others', opts, async () => {
  const [a, b, x] = [await phone('Ana'), await phone('Ben'), await phone('Cam')];
  const { rid, ids } = await together(a, [b, x]);
  await a.say('checkin', 'bye');
  await a.sync();
  const uid = await a.uid();
  assert.equal((await a.sb.rpc('delete_account')).error, null);
  assert.equal(sql(`select count(*) from auth.users where id = '${uid}'`), '0');
  assert.equal(sql(`select count(*) from public.envelopes where sender = '${uid}'`), '0');
  await rounds(b, x);
  assert.equal((await b.one('SELECT role FROM groups WHERE id = ?', ids[0]))!.role, 'organizer');
  await x.say('checkin', 'still working');
  await rounds(x, b);
  assert.equal((await b.one('SELECT message FROM checkins'))!.message, 'still working');
  assert.equal(sql(`select epoch from public.groups where id = '${rid}'`), '2');
});

test('an organizer hands over without leaving, and nothing they made is lost', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const { g, rid, ids } = await together(a, [b, c]);
  const [ub, uc] = [await b.uid(), await c.uid()];
  const what = async (p: Phone, kind: string) => (await p.all('SELECT data FROM items WHERE kind = ? AND removed = 0 ORDER BY at', kind)).map((r) => JSON.parse(r.data).what);
  // The only organizer cannot, whatever their app says.
  await a.engine.stepDown(g);
  await a.sync();
  assert.equal((await a.one("SELECT error FROM ops WHERE kind = 'stepdown'"))!.error, 'last organizer');
  assert.equal((await a.one('SELECT role FROM groups WHERE id = ?', g))!.role, 'organizer');
  assert.ok((await b.sb.rpc('make_organizer', { gid: rid, uid: uc })).error);

  await a.engine.makeOrganizer(g, ub);
  await rounds(a, b, c);
  const inv = await a.engine.invite(g);
  await a.sync();
  const pay = decodeInvite((await a.engine.invitePayload(inv))!)!;
  // Cy is offline for all of this. Ana writes two things and steps down before anyone has read them.
  c.net.on = false;
  await a.engine.saveItem(g, 'place', { what: 'The hall', type: 'meet' });
  await a.engine.setSetup(g, 'team.ask', { v: true });
  const old = await c.engine.saveItem(ids[1], 'skill', { what: 'Rude words' });
  c.net.on = true; await c.sync(); await a.sync(); c.net.on = false;
  await a.engine.removeItem(old);
  await a.engine.stepDown(g);
  await a.sync();
  assert.equal((await a.one('SELECT role FROM groups WHERE id = ?', g))!.role, 'member');
  c.net.on = true;
  await rounds(c, b, a);
  assert.deepEqual([await what(c, 'place'), await what(b, 'place')], [['The hall'], ['The hall']], 'written while they were an organizer');
  assert.ok((await what(b, 'log')).includes('Ana stepped down as an organizer'));
  assert.equal((await b.one("SELECT role FROM members WHERE user_id = ?", await a.uid()))!.role, 'member');

  // From now on they are a member like any other.
  await a.engine.saveItem(g, 'place', { what: 'The wrong hall', type: 'meet' });
  await rounds(a, b, c);
  assert.deepEqual(await what(c, 'place'), ['The hall']);
  assert.ok((await a.sb.rpc('make_organizer', { gid: rid, uid: uc })).error);
  const late = await phone('Late');
  await late.engine.acceptPayload(pay, false);
  await late.sync();
  assert.equal((await late.all("SELECT * FROM groups WHERE state = 'active'")).length, 0, 'their invitations stopped working');

  // Someone who joins after a new key, and so cannot read anything Ana sent, still gets all of it.
  await b.engine.removeMember(ids[0], uc, false);
  await rounds(b, a);
  const d = await phone('Dee');
  const inv2 = await b.engine.invite(ids[0], { inPerson: true });
  await b.sync();
  await d.engine.acceptPayload(decodeInvite((await b.engine.invitePayload(inv2))!)!, true);
  await rounds(d, b, a, d);
  assert.deepEqual(await what(d, 'place'), ['The hall']);
  assert.equal((await d.all('SELECT * FROM setup')).length, 1);
  assert.deepEqual(await what(d, 'skill'), [], 'what they took down stays down');
});

test('two organizers cannot both step down, and a wide group shows them nothing of the members after', opts, async () => {
  const [a, b, m] = [await phone('Ana'), await phone('Ben'), await phone('Mo')];
  const { g, rid, ids } = await together(a, [b, m], 'City or region');
  await a.engine.makeOrganizer(g, await b.uid());
  await rounds(a, b, m);
  await m.engine.saveItem(ids[1], 'suggest', { what: 'Private idea' });
  await m.say('help', 'stuck');
  await rounds(m, a, b);
  assert.equal((await a.all("SELECT * FROM items WHERE kind = 'suggest'")).length, 1);
  const r = await Promise.all([a.sb.rpc('step_down', { gid: rid }), b.sb.rpc('step_down', { gid: rid })]);
  assert.equal(r.filter((x) => x.error).length, 1);
  const gone = r[0].error ? b : a;
  await gone.sync();
  assert.equal((await gone.all("SELECT * FROM items WHERE kind = 'suggest'")).length, 0);
  assert.equal((await gone.all('SELECT * FROM checkins WHERE user_id = ?', await m.uid())).length, 0);
  assert.equal((await gone.all('SELECT * FROM members WHERE user_id = ?', await m.uid())).length, 0);
});

test('access rules: outsiders and direct writes', opts, async () => {
  const [a, b, x] = [await phone('Ana'), await phone('Ben'), await phone('Out')];
  const { rid } = await together(a, [b]);
  await x.engine.ensureUser();
  for (const t of ['groups', 'envelopes', 'group_keys', 'invites']) assert.deepEqual((await x.sb.from(t).select('*')).data, [], t);
  assert.equal((await x.sb.from('group_members').select('*')).data!.length, 0);
  assert.equal((await x.sb.from('profiles').select('*')).data!.length, 1, 'only your own profile');
  const uid = await x.uid();
  assert.ok((await x.sb.from('group_members').insert({ group_id: rid, user_id: uid })).error, 'cannot add yourself');
  assert.ok((await b.sb.from('group_members').update({ role: 'organizer' }).eq('user_id', await b.uid())).error, 'cannot promote yourself');
  assert.ok((await b.sb.rpc('make_organizer', { gid: rid, uid: await b.uid() })).error);
  assert.ok((await b.sb.rpc('remove_member', { gid: rid, uid: await a.uid(), p_ban: false })).error);
  assert.ok((await b.sb.rpc('rotate_key', { gid: rid, new_epoch: 2, p_meta: 'x', p_wraps: [] })).error);
  assert.ok((await b.sb.from('envelopes').insert({ group_id: rid, sender: await a.uid(), id: uuid(), epoch: 1, body: 'x' })).error, 'cannot write as someone else');
  assert.ok((await x.sb.from('envelopes').insert({ group_id: rid, sender: uid, id: uuid(), epoch: 1, body: 'x' })).error);
  assert.ok((await x.sb.from('push_tokens').select('*')).error);
  assert.ok((await x.sb.rpc('claim_push_targets', { p_sender: uid, p_envelopes: [] })).error);
  assert.deepEqual((await b.sb.from('invites').select('*')).data, [], 'members do not see invitations');
  // a member holding the group key cannot pass off a message as someone else's
  const key = Buffer.from((await b.one('SELECT key FROM group_keys'))!.key, 'base64url');
  const id = uuid();
  sql(`insert into public.envelopes (group_id, sender, id, epoch, body) values ('${rid}', '${await a.uid()}', '${id}', 1,
    '${sealMessage(key, b.me, { group: rid, epoch: 1, sender: await a.uid(), id }, { t: 'checkin', status: 'help', message: 'forged', at: Date.now() })}')`);
  await b.sync();
  assert.equal((await b.all("SELECT * FROM checkins WHERE message = 'forged'")).length, 0);
});

test('someone who never joins or shares anything never contacts the server', opts, async () => {
  const a = await phone('Solo');
  await a.say('checkin', 'only here');
  await a.sync();
  assert.equal((await a.sb.auth.getSession()).data.session, null);
});

test('an organizer can change a family to an extended family and back, on every phone', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { g, rid, ids } = await together(a, [b], 'Family');
  const kinds = async () => [(await a.one('SELECT kind FROM groups WHERE id = ?', g))!.kind, (await b.one('SELECT kind FROM groups WHERE id = ?', ids[0]))!.kind];
  const places = async (p: Phone, group: string) => (await p.all("SELECT data FROM items WHERE kind = 'place' AND removed = 0 AND group_id = ? ORDER BY data", group)).map((r) => JSON.parse(r.data).what);
  await a.engine.setSetup(g, 'bags.bags', { v: true });
  await a.engine.saveItem(g, 'place', { what: 'Our house', type: 'home' });
  await a.engine.saveItem(g, 'place', { what: 'The mailboxes', type: 'meet' });
  await b.engine.setHousehold(ids[0], true);
  await rounds(a, b);
  assert.deepEqual(await places(b, ids[0]), ['Our house', 'The mailboxes']);

  await assert.rejects(b.engine.setKind(ids[0], 'Extended family'), 'only an organizer');
  await assert.rejects(a.engine.setKind(g, 'Organization'), 'only between these two');
  await a.engine.setKind(g, 'Extended family');
  await rounds(a, b);
  assert.deepEqual(await kinds(), ['Extended family', 'Extended family']);
  assert.deepEqual([await places(b, ids[0]), await places(a, g), await places(a, '')], [['The mailboxes'], ['The mailboxes'], ['Our house']], 'a home goes back to whoever added it');
  assert.equal((await b.one('SELECT household FROM groups WHERE id = ?', ids[0]))!.household, 0);
  assert.equal((await b.all("SELECT * FROM setup WHERE key = 'bags.bags'")).length, 1, 'what was done is kept');
  assert.equal(sql(`select kind from public.groups where id = '${rid}'`), 'Family', 'the server is not told');
  await assert.rejects(b.engine.setPlan(ids[0], 'wildfire', 'x.y', { v: true }), 'only organizers change the plans now');

  await a.engine.setKind(g, 'Family');
  await rounds(a, b);
  assert.deepEqual(await kinds(), ['Family', 'Family']);
  await b.engine.setPlan(ids[0], 'wildfire', 'x.y', { v: true });
  await rounds(b, a);
  assert.equal((await a.all('SELECT * FROM plans')).length, 1, 'in a family, anyone changes the plans');
});

test('a phone that has not heard of a change of kind does not undo it', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const { g, ids } = await together(a, [b], 'Extended family');
  await a.engine.makeOrganizer(g, await b.uid());
  await rounds(a, b);
  // Ben renames the group while offline, and Ana changes its kind before he is back.
  await b.engine.setGroupInfo(ids[0], 'The Lees', '');
  await a.engine.setKind(g, 'Family');
  await a.sync();
  await rounds(b, a);
  for (const [p, id] of [[a, g], [b, ids[0]]] as const) assert.deepEqual({ ...(await p.one('SELECT name, kind FROM groups WHERE id = ?', id)) }, { name: 'The Lees', kind: 'Family' });
});
