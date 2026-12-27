// Invitations: what each is called, showing today's code again, and who joined with which.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeInvite, POSTER_DAYS, stillGood, titleOf, wayOf } from '../src/lib/core/invite.ts';
import { haveServer, phone } from './helpers.ts';

const DAY = 86400_000;
const NOW = Date.UTC(2027, 0, 5);
const made = (days: number, in_person = 0) => ({ in_person, created_at: NOW, expires_at: NOW + days * DAY });

test('an invitation is known by the way it was made', () => {
  assert.equal(wayOf(made(1, 1)), 'person');
  // The engine reads the clock for the end a moment before it does for the start.
  assert.equal(wayOf({ ...made(7), created_at: NOW + 5 }), 'distance');
  assert.equal(wayOf({ ...made(POSTER_DAYS), created_at: NOW + 5 }), 'poster');
});

test('a code made for today is used again until half its day is gone', () => {
  assert.ok(stillGood(made(1, 1), NOW));
  assert.ok(stillGood(made(1, 1), NOW + 11 * 3600_000));
  assert.ok(!stillGood(made(1, 1), NOW + 13 * 3600_000));
  assert.ok(!stillGood(made(1, 1), NOW + 2 * DAY));
});

test('an invitation goes by its own name, or by what it is', () => {
  const i = { name: '', code: '7F3AK-9CKMP', ...made(POSTER_DAYS) };
  assert.equal(titleOf(i), 'Poster 7F3AK-9CKMP');
  assert.equal(titleOf({ ...i, name: 'Hall door' }), 'Hall door');
  assert.equal(titleOf({ ...i, ...made(7) }), 'Link 7F3AK-9CKMP');
  assert.equal(titleOf({ ...i, code: null, ...made(1, 1) }), 'Code shown in person');
});

test('the phone that made an invitation knows who joined with it, and the server is never told its name', { skip: haveServer ? false : 'needs a local Supabase: npm run test:server' }, async () => {
  const [a, b, c, d] = [await phone('Ana'), await phone('Ben'), await phone('Cy'), await phone('Di')];
  const g = await a.group('Heddlestone');
  const poster = await a.engine.invite(g, { code: true, days: POSTER_DAYS, name: 'Hall door' });
  const asks = await a.engine.invite(g, { inPerson: true, approval: true });
  await a.sync();
  const pay = async (i: string) => decodeInvite((await a.engine.invitePayload(i))!)!;
  const { code } = await a.one('SELECT code FROM invites WHERE id = ?', poster);
  await b.engine.acceptPayload(await pay(poster), true);
  await c.engine.acceptCode(code, (await c.engine.previewCode(code))!);
  await d.engine.acceptPayload(await pay(asks), true);
  for (const p of [b, c, d, a, b, c, d, a]) await p.sync();
  const [ub, uc, ud] = [await b.uid(), await c.uid(), await d.uid()];
  const who = async (i: string) => (await a.all('SELECT user_id FROM invite_uses WHERE invite_id = ?', i)).map((r) => r.user_id).sort();
  assert.deepEqual(await who(poster), [ub, uc].sort(), 'scanned, and typed as a short code');
  assert.deepEqual(await who(asks), [ud], 'also while they wait to be let in');
  assert.equal((await a.one('SELECT status FROM members WHERE user_id = ?', ud)).status, 'pending');
  const { data } = await a.sb.from('invites').select('*');
  assert.ok(data!.length === 2 && !JSON.stringify(data).includes('Hall door'));

  // Ben joined before the phone kept track. It is worked out once, from what Ben sent when joining.
  await a.db.runAsync('DELETE FROM invite_uses WHERE user_id = ?', ub);
  await a.sync();
  assert.deepEqual(await who(poster), [ub, uc].sort());
  // If that invitation is gone, the phone says nothing, and does not look again.
  await a.db.runAsync('DELETE FROM invite_uses WHERE user_id = ?', ub);
  await a.db.runAsync('DELETE FROM invites WHERE id = ?', poster);
  await a.sync();
  assert.deepEqual((await a.all('SELECT invite_id FROM invite_uses WHERE user_id = ?', ub)).map((r) => r.invite_id), ['']);

  // Someone who leaves still counts.
  await d.engine.leave((await d.one("SELECT id FROM groups WHERE state != 'left'")).id);
  await d.sync();
  await a.sync();
  assert.deepEqual(await who(asks), [ud]);
});
