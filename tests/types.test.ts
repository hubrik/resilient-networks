import assert from 'node:assert/strict';
import test from 'node:test';
import { getInvitable, getMembers, getSaid, getSharedGroups, setSaid } from '../src/db/shared.ts';
import { KINDS } from '../src/content/kinds.ts';
import { NAMED, TYPE, named } from '../src/lib/core/kind.ts';
import { findCard } from '../src/lib/core/contactmatch.ts';
import { initials } from '../src/lib/core/initials.ts';
import { inviteText } from '../src/lib/core/invitetext.ts';
import { circleOf, readRole, writeRole } from '../src/lib/core/types.ts';
import { migrate } from '../src/db/schema.ts';
import { joinEntries } from '../src/db/connected.ts';
import { nodeDb } from './helpers.ts';

test('someone can be several types, with own words after them', () => {
  const role = writeRole(['Friend', 'Extended family'], ' met at choir, sings alto ');
  assert.equal(role, 'Extended family, Friend, met at choir, sings alto');
  assert.deepEqual(readRole(role, 'family'), { types: ['Extended family', 'Friend'], own: 'met at choir, sings alto' });
});

test('the closest type decides where someone is sorted', () => {
  assert.equal(circleOf(['Friend', 'Lives with me']), 'household');
  assert.equal(circleOf(['Neighbour', 'Extended family']), 'family');
  assert.equal(circleOf(['Local resource', 'Neighbour']), 'neighbours');
  assert.equal(circleOf(['Local resource']), 'resources');
  assert.equal(circleOf([]), 'family');
});

test('people saved before keep what they were and where they were sorted', () => {
  assert.deepEqual(readRole('Neighbour, 2 doors down', 'neighbours'), { types: ['Neighbour'], own: '2 doors down' });
  assert.deepEqual(readRole('Fire hall', 'resources'), { types: ['Local resource'], own: 'Fire hall' });
  assert.deepEqual(readRole('Sister', 'household'), { types: ['Lives with me'], own: 'Sister' });
  assert.deepEqual(readRole('', 'family'), { types: [], own: '' });
});

test('shared groups come only from connected phones, and never show hidden members', async () => {
  const db = nodeDb();
  await migrate(db);
  const person = (id: string, user: string | null) => db.runAsync("INSERT INTO people (id, name, circle, remote_user) VALUES (?, 'Sam', 'family', ?)", id, user);
  await person('linked', 'u1');
  await person('same-name', null);
  const group = async (id: string, o: { kind?: string; state?: string; broadcast?: number; role?: string; room?: string; status?: string } = {}) => {
    await db.runAsync('INSERT INTO groups (id, name, kind, created_at, state, broadcast, role, room_of) VALUES (?, ?, ?, 1, ?, ?, ?, ?)',
      id, id, o.kind ?? 'Neighbourhood', o.state ?? 'active', o.broadcast ?? 0, o.role ?? 'member', o.room ?? null);
    await db.runAsync("INSERT INTO members (group_id, user_id, role, status, name) VALUES (?, 'u1', 'member', ?, 'Sam')", id, o.status ?? 'active');
  };
  await group('street');
  await group('hidden', { broadcast: 1 });
  await group('hidden, I organize', { broadcast: 1, role: 'organizer' });
  await group('one to one', { kind: 'Connection' });
  await group('organizers room', { room: 'street' });
  await group('left', { state: 'left' });
  await group('not let in yet', { status: 'pending' });
  const got = await getSharedGroups(db);
  assert.deepEqual(got.map((g) => [g.person, g.name]), [['linked', 'hidden, I organize'], ['linked', 'street']]);
});

test('I can say which member someone is, which shows our groups and nothing more', async () => {
  const db = nodeDb();
  await migrate(db);
  await db.runAsync("INSERT INTO people (id, name, circle, remote_user) VALUES ('sonja', 'Sonja', 'family', NULL), ('ben', 'Ben', 'family', 'u2'), ('new', 'Sonja L', 'family', NULL)");
  const group = (id: string, o: { kind?: string; broadcast?: number; role?: string; room?: string } = {}) =>
    db.runAsync("INSERT INTO groups (id, name, kind, created_at, state, role, broadcast, room_of) VALUES (?, ?, ?, 1, 'active', ?, ?, ?)", id, id, o.kind ?? 'Family', o.role ?? 'member', o.broadcast ?? 0, o.room ?? null);
  const join = (g: string, u: string, name: string, status = 'active') => db.runAsync("INSERT INTO members (group_id, user_id, role, status, name) VALUES (?, ?, 'member', ?, ?)", g, u, status, name);
  await group('home');
  await group('street');
  await group('hidden', { broadcast: 1 });
  await group('hidden, mine', { broadcast: 1, role: 'organizer' });
  await group('one to one', { kind: 'Connection' });
  await group('room', { room: 'street' });
  for (const g of ['home', 'street', 'hidden', 'hidden, mine', 'one to one', 'room']) await join(g, 'u1', 'Sonja');
  await join('home', 'me', 'Me');
  await join('home', 'u2', 'Ben');
  await join('home', 'u3', 'Sonja');
  await join('home', 'u4', 'Blocked');
  await join('home', 'u5', '');
  await join('home', 'u6', 'Waiting', 'pending');
  await join('hidden', 'u7', 'Hidden organizer');
  await db.runAsync("INSERT INTO peers (user_id, sign_pub, box_pub, blocked) VALUES ('u4', 's', 'b', 1), ('u1', 's', 'b', 0)");
  const members = async () => (await getMembers(db as never, 'me')).map((m) => ({ ...m }));
  const shared = async (id: string) => (await getSharedGroups(db as never)).filter((g) => g.person === id).map((g) => g.name);

  assert.deepEqual(await shared('sonja'), [], 'nobody is matched by name');
  const list = await members();
  assert.deepEqual(list.map((m) => m.user).sort(), ['u1', 'u3']);
  assert.equal(list.find((m) => m.user === 'u1')!.groups, 'hidden, mine, home, street');

  assert.equal(await setSaid(db as never, 'sonja', 'u1'), true);
  assert.deepEqual(await shared('sonja'), ['hidden, mine', 'home', 'street']);
  assert.deepEqual({ ...(await getSaid(db as never, 'sonja')) }, { name: 'Sonja', verified: 0 });
  assert.deepEqual((await members()).map((m) => m.user), ['u3'], 'one member is one person');
  assert.equal((await getInvitable(db as never, 'sonja')).find((g) => g.name === 'hidden, mine')!.there, 'active');
  assert.equal((await db.getFirstAsync<{ remote_user: string | null }>("SELECT remote_user FROM people WHERE id = 'sonja'"))!.remote_user, null, 'not a connection');
  await db.runAsync("UPDATE peers SET verified = 1 WHERE user_id = 'u1'");
  assert.equal((await getSaid(db as never, 'sonja'))!.verified, 1);

  await setSaid(db as never, 'sonja', null);
  assert.deepEqual(await shared('sonja'), []);
  assert.equal(await setSaid(db as never, 'ben', 'u1'), false, 'a connection is never replaced');

  // Connecting in person replaces a wrong choice.
  await setSaid(db as never, 'new', 'u3');
  await db.runAsync("INSERT INTO people (id, name, circle, remote_user) VALUES ('scanned', 'Sonja', 'family', 'u1')");
  await joinEntries(db as never, 'scanned', 'new');
  assert.deepEqual(await shared('new'), ['hidden, mine', 'home', 'street']);
  assert.equal(await getSaid(db as never, 'new'), null);
  assert.ok((await members()).some((m) => m.user === 'u3'));

  // Someone who leaves every group can be chosen again later.
  await setSaid(db as never, 'sonja', 'u3');
  await db.runAsync("DELETE FROM members WHERE user_id = 'u3'");
  assert.deepEqual(await shared('sonja'), []);
  assert.equal(await getSaid(db as never, 'sonja'), null);
});

test('a group’s name comes with the type it was started as, also when it is saved under another', async () => {
  const db = nodeDb();
  await migrate(db);
  const got = async (kind: string, rows: Record<string, unknown> = {}) => {
    await db.runAsync("INSERT OR REPLACE INTO groups (id, name, kind, created_at, state, role) VALUES ('g', 'Ours', ?, 1, 'active', 'organizer')", kind);
    await db.runAsync('DELETE FROM setup');
    for (const [key, v] of Object.entries(rows)) await db.runAsync("INSERT INTO setup (group_id, key, data, at) VALUES ('g', ?, ?, 1)", key, JSON.stringify({ v }));
    return (await db.getFirstAsync<{ type: string; named: string }>(`SELECT ${TYPE} AS type, ${NAMED} AS named FROM groups g`))!;
  };
  for (const k of KINDS.filter((x) => !x.hidden)) assert.deepEqual({ ...(await got(k.as?.kind ?? k.kind, k.as?.rows)) }, { type: k.kind, named: `Ours · ${k.kind}` });
  // Not said yet, taken back, or not a list.
  for (const rows of [{}, { 'about.area': null }, { 'about.area': [] }, { 'about.area': true }]) assert.equal((await got('City or region', rows)).type, 'City or region');
  assert.equal(named({ name: 'Ours', type: 'Family' }), 'Ours · Family');
  assert.equal(named({ name: 'My home' }), 'My home');
  assert.equal(named(null), undefined);
});

test('someone can be invited only to groups I organize, and known members are marked', async () => {
  const db = nodeDb();
  await migrate(db);
  await db.runAsync("INSERT INTO people (id, name, circle, remote_user) VALUES ('sam', 'Sam', 'family', 'u1'), ('lee', 'Lee', 'family', NULL)");
  const group = (id: string, state: string, role: string | null, kind = 'Family', room: string | null = null) =>
    db.runAsync('INSERT INTO groups (id, name, kind, created_at, state, role, room_of) VALUES (?, ?, ?, 1, ?, ?, ?)', id, id, kind, state, role ?? 'member', room);
  await group('a mine', 'active', 'organizer');
  await group('b waiting', 'active', 'organizer');
  await group('c open', 'active', 'organizer');
  await group('d not started', 'local', null);
  await group('member only', 'active', 'member');
  await group('left', 'left', 'organizer');
  await group('one to one', 'active', 'organizer', 'Connection');
  await group('room', 'active', 'organizer', 'Family', 'a mine');
  await db.runAsync("INSERT INTO members (group_id, user_id, role, status, name) VALUES ('a mine', 'u1', 'member', 'active', 'Sam'), ('b waiting', 'u1', 'member', 'pending', 'Sam')");
  const got = async (who: string) => (await getInvitable(db, who)).map((g) => [g.name, g.there]);
  assert.deepEqual(await got('sam'), [['a mine', 'active'], ['b waiting', 'pending'], ['c open', null], ['d not started', null]]);
  assert.deepEqual(await got('lee'), [['a mine', null], ['b waiting', null], ['c open', null], ['d not started', null]]);
});

test('one message carries every invitation', () => {
  const a = { group: 'Home', link: 'x://a', code: 'AAA' };
  assert.equal(inviteText([a]), 'Join Home on Resilient Networks, so we can check on each other in an emergency.\nx://a\nOr open the app and type the code AAA\nThis invitation expires in 7 days.');
  const both = inviteText([a, { group: 'Street', link: 'x://b', code: null }]);
  for (const part of ['Home (code AAA):\nx://a', 'Street:\nx://b', 'These invitations expire in 7 days.']) assert.ok(both.includes(part), part);
});

test('someone is found in this phone’s contacts by number, then by name, and never by guessing', () => {
  const card = (id: string, name: string, ...phones: string[]) => ({ id, name, phoneNumbers: phones.map((number) => ({ number })) });
  const cards = [card('a', 'Mom', '+1 250-555-0101'), card('b', 'Sam Lee', '(250) 555-0199'), card('c', 'Ana Lee', '250 555 0199'), card('d', 'Jo'), card('e', 'Jo', '911')];
  const find = (name: string, phone: string) => findCard(cards, { name, phone })?.id ?? null;
  assert.equal(find('Sonja', '(250) 555-0101'), 'a');
  assert.equal(find('Ana Lee', '2505550199'), 'c', 'a shared number goes to the one with the name');
  assert.equal(find('ana  lee', '2505550000'), 'c', 'an old number still finds the name');
  assert.equal(find('Jo', ''), null, 'two with the same name');
  assert.equal(find('Fire', '911'), 'e');
  assert.equal(find('Nobody', ''), null);
});

test('initials stand in for a photo', () => {
  assert.equal(initials('Sam Lee'), 'SL');
  assert.equal(initials('Ana Maria de la Cruz'), 'AC');
  assert.equal(initials('mom'), 'M');
  assert.equal(initials('Émile (neighbour)'), 'É');
  assert.equal(initials('Fire hall 2'), 'F2');
  assert.equal(initials('  '), '');
});
