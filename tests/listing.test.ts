// Finding a neighbourhood or town that already has a group, against a real (local) Supabase.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { haveServer, phone, type Phone } from './helpers.ts';

const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const NEAR = ['Neighbourhood', 'Community'];
const word = () => `w${randomUUID().slice(0, 8)}`;
const remote = async (p: Phone, g: string) => (await p.one('SELECT remote_id FROM groups WHERE id = ?', g))!.remote_id as string;

test('a listed group is found by name or area, and an organizer confirms who joins', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const w = word();
  const g = await a.group(`Cedar ${w}`);
  assert.deepEqual(await b.engine.findGroups(w, NEAR), [], 'not before an organizer lists it');
  await a.engine.listGroup(g, 'Neighbourhood', 'Nelson, BC');
  const [hit, ...rest] = await b.engine.findGroups(`nelson ${w.toUpperCase()}`, NEAR);
  assert.equal(rest.length, 0);
  assert.deepEqual([hit.name, hit.type, hit.place], [`Cedar ${w}`, 'Neighbourhood', 'Nelson, BC']);
  assert.deepEqual(Object.keys(hit).sort(), ['code', 'group_id', 'name', 'place', 'type'], 'nothing else is shown');
  assert.deepEqual(await b.engine.findGroups(w, ['City']), [], 'only in its own circle');
  const seen = await b.engine.previewCode(hit.code);
  assert.equal(seen.members, null, 'not how many are in it');
  const id = await b.engine.acceptCode(hit.code, seen);
  await b.sync();
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'pending');
  assert.equal((await b.all('SELECT * FROM group_keys')).length, 0);
  await a.sync();
  await a.engine.approve(g, await b.uid());
  for (const p of [a, b, a, b]) await p.sync();
  assert.equal((await b.one('SELECT state FROM groups WHERE id = ?', id))!.state, 'active');
  assert.equal((await b.all('SELECT * FROM group_keys')).length, 1);
});

test('it can be renamed, moved and taken out again', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const w = word();
  const g = await a.group(w, 'City or region');
  await a.engine.listGroup(g, 'City', 'Nelson');
  const code = (await a.engine.listing(g))!.code;
  await a.engine.listGroup(g, 'City', 'Castlegar');
  assert.deepEqual((await b.engine.findGroups(w, ['City', 'Region'])).map((x) => [x.place, x.code]), [['Castlegar', code]]);
  await a.engine.unlistGroup(g);
  assert.deepEqual(await b.engine.findGroups(w, ['City', 'Region']), []);
  await assert.rejects(b.engine.previewCode(code), /cancelled/);
  await a.engine.listGroup(g, 'City', 'Nelson');
  const inv = (await a.engine.listing(g))!.invite_id;
  await a.engine.cancelInvite(inv); // from the page with invitations
  await a.sync();
  assert.equal(await a.engine.listing(g), null);
});

test('a family is never listed, and nor is a group that lets people straight in', opts, async () => {
  const a = await phone('Ana');
  const fam = await a.group(word(), 'Family');
  await assert.rejects(a.engine.listGroup(fam, 'Neighbourhood', 'Nelson'), /not for this group/);
  assert.equal((await a.one('SELECT cancelled FROM invites WHERE group_id = ?', fam))!.cancelled, 1, 'its invitation does not stay behind');
  const g = await a.group(word());
  const open = await a.engine.invite(g, { code: true });
  await a.sync();
  const code = (await a.one('SELECT code FROM invites WHERE id = ?', open))!.code;
  const put = async (x: object) => (await a.sb.rpc('list_group', { gid: await remote(a, g), p_invite: open, p_code: code, p_name: 'x', p_type: 'Neighbourhood', p_place: 'Nelson', ...x })).error?.message;
  assert.match((await put({}))!, /does not fit/);
  assert.match((await put({ p_type: 'City' }))!, /not for this group/);
});

test('someone who is not an organizer cannot list, unlist, or read the list itself', opts, async () => {
  const [a, x] = [await phone('Ana'), await phone('Mal')];
  const w = word();
  const g = await a.group(w);
  await a.engine.listGroup(g, 'Neighbourhood', 'Nelson');
  await x.engine.ensureUser();
  const l = (await a.engine.listing(g))!;
  assert.deepEqual((await x.sb.from('listings').select('*')).data, []);
  assert.ok((await x.sb.from('listings').insert({ ...l })).error);
  assert.ok((await a.sb.from('listings').update({ place: 'Elsewhere' }).eq('group_id', l.group_id)).error, 'not even around the checks');
  assert.ok((await x.sb.rpc('unlist_group', { gid: l.group_id })).error);
  assert.ok((await x.sb.rpc('list_group', { gid: l.group_id, p_invite: l.invite_id, p_code: l.code, p_name: 'Mine', p_type: 'Neighbourhood', p_place: 'Nelson' })).error);
  assert.deepEqual((await x.sb.rpc('renew_listings')).data, []);
  assert.equal((await x.engine.findGroups(w, NEAR)).length, 1);
});

test('searches need three letters and are limited', opts, async () => {
  const x = await phone('Mal');
  assert.deepEqual(await x.engine.findGroups('ab', NEAR), []);
  for (let i = 0; i < 40; i++) await x.engine.findGroups('nothing%here', NEAR);
  await assert.rejects(x.engine.findGroups('nelson', NEAR), /Too many searches/);
});

test('an organizer’s phone keeps the group in the search', opts, async () => {
  const a = await phone('Ana');
  const g = await a.group(word());
  await a.engine.listGroup(g, 'Neighbourhood', 'Nelson');
  a.clock.skew = 30 * 86400_000;
  await a.db.runAsync('UPDATE invites SET expires_at = 1');
  await a.sync();
  assert.ok((await a.one('SELECT expires_at FROM invites'))!.expires_at > Date.now() + 89 * 86400_000);
});
