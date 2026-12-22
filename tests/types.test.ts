import assert from 'node:assert/strict';
import test from 'node:test';
import { getSharedGroups } from '../src/db/shared.ts';
import { circleOf, readRole, writeRole } from '../src/lib/core/types.ts';
import { migrate } from '../src/db/schema.ts';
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
