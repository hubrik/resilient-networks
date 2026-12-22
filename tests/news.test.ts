// A group's news: what a post holds, who sees it where, and who has answered.
import assert from 'node:assert/strict';
import test from 'node:test';
import { answersTask, answersTo, canReply, findPosts, postData, postOf, seenKey, sortPosts, tally, asText, type PostData } from '../src/lib/core/news.ts';
import { taskState } from '../src/lib/core/setup.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const DAY = 86400_000;
const NOW = 1_800_000_000_000;
const item = (id: string, data: PostData, at = NOW, owner = 'x') => ({ id, owner, at, data });

test('the whole text of a post is where older versions of the app look for it', () => {
  const d = postData({ title: ' Road closed: Main St ', body: 'Use Mill St.\n', type: 'urgent' }, NOW);
  assert.equal(d.what, 'Road closed: Main St\nUse Mill St.');
  const p = postOf(item('a', d));
  assert.deepEqual([p.title, p.body, p.type, p.posted, p.changed], ['Road closed: Main St', 'Use Mill St.', 'urgent', NOW, undefined]);
  // And a post from an older version still reads well here.
  const old = postOf(item('b', { what: 'Potluck on Friday' }));
  assert.deepEqual([old.title, old.body, old.type, old.pin], ['', 'Potluck on Friday', 'update', false]);
  // Nonsense from a changed app does not break the page.
  const odd = postOf(item('c', { what: 5, title: {}, type: 'boss', until: 'x', posted: NaN } as never));
  assert.deepEqual([odd.title, odd.body, odd.type, odd.until, odd.posted], ['', '', 'update', undefined, NOW]);
});

test('new words are marked as changed and become unread; a pin or an end date is not', () => {
  const first = item('a', postData({ title: 'Water at the hall', body: '', type: 'update' }, NOW));
  const pinned = item('a', postData({ title: 'Water at the hall', body: '', type: 'update', pin: true }, NOW + 1, first), NOW + 1);
  assert.equal(pinned.data.changed, undefined);
  assert.equal(seenKey(postOf(pinned)), 'a');
  const fixed = postOf(item('a', postData({ title: 'Water at the school', body: '', type: 'update', pin: true }, NOW + 2, pinned), NOW + 2));
  assert.deepEqual([fixed.posted, fixed.changed], [NOW, NOW + 2]);
  assert.notEqual(seenKey(fixed), 'a');
});

test('pinned posts come first, and a post moves to the older ones by itself', () => {
  const list = [
    item('new', postData({ title: 'New', body: '', type: 'update' }, NOW)),
    item('pin', postData({ title: 'Pin', body: '', type: 'know', pin: true }, NOW - 60 * DAY)),
    item('over', postData({ title: 'Over', body: '', type: 'update', pin: true, until: NOW - 1 }, NOW - DAY)),
    item('long', postData({ title: 'Long', body: '', type: 'know', until: NOW + DAY }, NOW - 90 * DAY)),
    item('old', postData({ title: 'Old', body: 'about wood', type: 'update' }, NOW - 31 * DAY)),
  ];
  const { current, older } = sortPosts(list, NOW);
  assert.deepEqual(current.map((p) => p.id), ['pin', 'new', 'long']);
  assert.deepEqual(older.map((p) => p.id), ['over', 'old']);
  assert.deepEqual(findPosts(older, 'WOOD old').map((p) => p.id), ['old']);
});

test('“Got it” and words are not offers to do a task, but “I can help” is', () => {
  const r = [
    { id: '1', owner: 'b', at: 1, data: { to: 'p', ack: true } },
    { id: '2', owner: 'c', at: 2, data: { to: 'p' } },
    { id: '3', owner: 'd', at: 3, data: { to: 'p', say: 'Is it open?' } },
    { id: '4', owner: 'd', at: 4, data: { to: 'other', ack: true } },
  ];
  const a = answersTo({ id: 'p' }, r);
  assert.deepEqual([a.acks, a.helpers, a.says].map((x) => x.map((y) => y.id)), [['1'], ['2'], ['3']]);
  assert.equal(answersTo({ id: 'p', changed: 9 }, r).acks.length, 0, 'the words changed since');
  assert.equal(answersTo({ id: 'p', changed: 9 }, [{ ...r[0], data: { to: 'p', ack: true, of: 9 } }]).acks.length, 1);
  const s = taskState({}, 'p', r.filter((x) => answersTask(x.data)).map((x) => ({ to: x.data.to, owner: x.owner, at: x.at })), NOW);
  assert.deepEqual(s.offers, ['c']);
});

test('replies are for groups where people see each other, unless turned off', () => {
  const g = (kind: string, broadcast = 0) => ({ kind, broadcast });
  assert.ok(canReply(g('Neighbourhood'), false, { quiet: false }));
  assert.ok(!canReply(g('Neighbourhood'), true, { quiet: false }));
  assert.ok(!canReply(g('Neighbourhood'), false, { quiet: true }));
  assert.ok(!canReply(g('Organization'), false, { quiet: false }));
  assert.ok(!canReply(g('City', 1), false, { quiet: false }));
  assert.match(asText(postOf(item('a', { what: 'Hi' })), 'Elm St'), /^Elm St:\nHi\nFrom an organizer\. Not an official alert\.$/);
});

const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const items = async (p: Phone, kind: string) => (await p.all('SELECT * FROM items WHERE kind = ? AND removed = 0 ORDER BY at', kind)).map((i) => ({ ...i, data: JSON.parse(i.data) }));

test('a member suggests a post, an organizer publishes it, and people answer', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const all = async () => { for (let i = 0; i < 2; i++) for (const p of [b, c, a]) await p.sync(); };
  const g = await a.group('Heddlestone', 'Neighbourhood');
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  const pay = decodeInvite((await a.engine.invitePayload(inv))!)!;
  const [gb, gc] = [await b.engine.acceptPayload(pay, true), await c.engine.acceptPayload(pay, true)];
  await all();
  const s = await b.engine.saveItem(gb, 'suggest', { what: 'Bridge is out' });
  await all();
  assert.equal((await items(a, 'suggest'))[0].data.what, 'Bridge is out');
  // Nobody but the person who wrote a suggestion can change its words.
  await c.engine.saveItem(gc, 'suggest', { what: 'All fine' }, s);
  await all();
  assert.equal((await items(a, 'suggest'))[0].data.what, 'Bridge is out');

  const id = await a.engine.saveItem(g, 'notice', postData({ title: 'Bridge is out', body: '', type: 'urgent', suggestion: s }, Date.now()));
  await all();
  await b.engine.saveItem(gb, 'reply', { to: id, ack: true });
  await c.engine.saveItem(gc, 'reply', { to: id, say: 'Thanks' });
  // A member's phone cannot correct or pin a post, even if it tries.
  await c.engine.saveItem(gc, 'notice', { what: 'Bridge is fine' }, id);
  await all();
  const got = answersTo({ id }, await items(a, 'reply') as never);
  assert.deepEqual(got.acks.map((r) => r.owner), [await b.uid()]);
  assert.deepEqual(got.says.map((r) => [r.owner, r.say]), [[await c.uid(), 'Thanks']]);
  assert.equal((await items(b, 'notice'))[0].data.what, 'Bridge is out');
});

test('a question shows its answers in older versions, counts one answer each, and starts again when it changes', () => {
  const d = postData({ title: 'Which day?', body: 'For the work party', type: 'ask', options: ['Saturday', ' Sunday ', 'Saturday', ''] }, NOW);
  assert.equal(d.what, 'Which day?\nFor the work party\n• Saturday\n• Sunday');
  const p = postOf(item('q', d));
  assert.deepEqual([p.body, p.options], ['For the work party', ['Saturday', 'Sunday']]);
  const v = (owner: string, pick: unknown, at = 1, of = 0) => ({ id: owner + at, owner, at, data: { to: 'q', pick, of } });
  assert.deepEqual(tally(p, [v('a', 0), v('b', 0, 1), v('b', 1, 2), v('c', 9), v('d', 'x')]).map((x) => x.who), [['a'], ['b']]);
  assert.deepEqual(tally({ ...p, changed: 5 }, [v('a', 0), v('b', 1, 1, 5)]).map((x) => x.who), [[], ['b']]);
  // Turned into an ordinary post, the answers go.
  assert.equal(postData({ title: 'Saturday it is', body: '', type: 'update' }, NOW, item('q', d)).options, undefined);
});
