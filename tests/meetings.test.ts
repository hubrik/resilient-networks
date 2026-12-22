// A group's meetings: planning, answering, running one with no signal, and what comes out of it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { MEETING_TYPES } from '../src/content/meetings.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { decided, heads, ics, isOver, length, meetingData, meetingOf, nextDate, rsvpKind, rsvps, safeLink, short, summary, tasksFrom, timed, tooLong, votes, whoCame } from '../src/lib/core/meetings.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const at = (y: number, m: number, d: number, h = 19) => new Date(y, m - 1, d, h).getTime();
const item = (kind: string, data: object, owner = '', when = 1, id = `${kind}${owner}${when}`) => ({ id, kind, owner, at: when, data: data as Record<string, unknown> });

test('every kind of meeting has a plan that fits, and older versions can read it', () => {
  const first = MEETING_TYPES.find((t) => t.id === 'first')!;
  assert.equal(length(first.parts), 45, 'the 45-minute plan in the launch kit');
  for (const t of MEETING_TYPES) {
    const d = meetingData({ title: t.title || 'Own', when: at(2027, 3, 2), parts: t.parts, bring: t.bring, repeat: t.repeat });
    assert.ok(!tooLong(d), t.id);
    for (const p of t.parts) assert.ok(d.agenda!.includes(p.t), `${t.id}: ${p.t}`);
  }
  assert.deepEqual(timed(first.parts, 0).slice(0, 3).map((p) => p.at / 60_000), [0, 5, 15]);
  const old = meetingOf(item('meeting', { what: 'Potluck', when: 5, detail: 'Hall', agenda: '1. Eat' }));
  assert.deepEqual([old.title, old.where, old.text, old.at], ['Potluck', 'Hall', '1. Eat', 5]);
  const odd = meetingOf(item('meeting', { what: 3, when: 'x', parts: [null, { t: 1 }, { t: 'ok', m: -5, go: 'rm' }], dates: 'no', link: 'javascript:alert(1)' }));
  assert.deepEqual([odd.title, odd.at, odd.parts, odd.link], ['', null, [{ t: 'ok', m: 0, how: undefined, go: undefined }], undefined]);
  assert.equal(safeLink('http://x.y'), '');
});

test('a meeting with several dates, or a cancelled one, is never treated as set', () => {
  const dates = [at(2027, 3, 9), at(2027, 3, 2)];
  const d = meetingData({ title: 'Plan', dates, parts: [{ t: 'Hello', m: 5 }] });
  assert.match(d.agenda!, /^The date is not decided/, 'said in words to older versions, which show the first date');
  const m = meetingOf(item('meeting', d));
  assert.deepEqual([m.at, m.when, m.dates], [null, dates[1], [dates[1], dates[0]]]);
  const v = votes(m.dates!, rsvps('m', [item('rsvp', { to: 'm', dates: [dates[0]] }, 'b'), item('rsvp', { to: 'm', dates }, 'c')]));
  assert.deepEqual(v.map((x) => x.who), [['c'], ['b', 'c']]);
  const set = meetingOf(item('meeting', meetingData({ ...d, title: 'Plan', dates: undefined, when: dates[0] })));
  assert.deepEqual([set.at, set.dates], [dates[0], []]);
  const off = meetingData({ title: 'Plan', when: dates[0], off: true });
  assert.equal(off.what, 'Cancelled: Plan');
  assert.deepEqual([meetingOf(item('meeting', off)).at, meetingOf(item('meeting', off)).title], [null, 'Plan']);
});

test('the latest answer counts, and only a yes looks like one to older versions', () => {
  assert.deepEqual([rsvpKind({ to: 'm', going: 'yes' }), rsvpKind({ to: 'm', going: 'no' }), rsvpKind({ to: 'm', dates: [1] })], ['reply', 'rsvp', 'rsvp']);
  const r = rsvps('m', [
    item('reply', { to: 'm' }, 'old'), item('reply', { to: 'm', n: 3, needs: ['ride', 'gold'] }, 'b', 1), item('rsvp', { to: 'm', going: 'no' }, 'c', 2),
    item('reply', { to: 'm', n: 2 }, 'c', 1), item('reply', { to: 'other' }, 'd'), item('reply', { to: 'm', n: 9999 }, 'e'),
  ]);
  assert.deepEqual(r.map((x) => [x.owner, x.going, x.n]).sort(), [['b', 'yes', 3], ['c', 'no', 1], ['e', 'yes', 20], ['old', 'yes', 1]]);
  assert.deepEqual(r.find((x) => x.owner === 'b')!.needs, ['ride']);
  assert.equal(heads(r), 24);
});

test('a repeat keeps the same weekday of the month and is never in the past', () => {
  const d = (ms: number) => { const x = new Date(ms); return [x.getFullYear(), x.getMonth() + 1, x.getDate(), x.getDay(), x.getHours()]; };
  assert.deepEqual(d(nextDate(at(2027, 3, 9), 'month', 0)), [2027, 4, 13, 2, 19]); // second Tuesday
  assert.deepEqual(d(nextDate(at(2027, 3, 31), 'month', 0)), [2027, 4, 28, 3, 19]); // no fifth Wednesday in April
  assert.deepEqual(d(nextDate(at(2027, 3, 9), 'year', 0)), [2028, 3, 14, 2, 19]);
  assert.deepEqual(d(nextDate(at(2027, 3, 9), 'season', at(2028, 1, 1))), [2028, 3, 14, 2, 19]);
});

test('a meeting is over when it is ended, or well after it should have finished', () => {
  const m = meetingOf(item('meeting', meetingData({ title: 'x', when: 1000 * HOUR, parts: [{ t: 'a', m: 180 }] })));
  assert.ok(!isOver(m, 1003.5 * HOUR));
  assert.ok(isOver(m, 1004.5 * HOUR));
  assert.ok(isOver({ ...m, ended: 1 }, 1000 * HOUR));
});

test('the calendar file is one that calendars accept', () => {
  const m = meetingOf(item('meeting', meetingData({ title: 'Soup, songs; and "é"', when: Date.UTC(2027, 2, 9, 3), detail: 'Hall\nBack door', link: 'https://example.org/a', parts: [{ t: 'a', m: 45 }] }), '', 1, 'id1'));
  const f = ics(m, 'Heddlestone é'.repeat(8), Date.UTC(2027, 0, 1));
  assert.ok(f.startsWith('BEGIN:VCALENDAR\r\n') && f.endsWith('END:VCALENDAR\r\n'));
  assert.match(f, /DTSTART:20270309T030000Z\r\nDTEND:20270309T034500Z/);
  assert.ok(f.includes('SUMMARY:Soup\\, songs\\; and'));
  assert.ok(f.includes('LOCATION:Hall\\nBack door'));
  for (const l of f.split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75);
});

const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const items = async (p: Phone) => (await p.all('SELECT * FROM items WHERE removed = 0')).map((i) => ({ ...i, data: JSON.parse(i.data) }));

test('a whole meeting runs in airplane mode, and what was decided reaches everyone later', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const all = async () => { for (let i = 0; i < 2; i++) for (const p of [b, c, a]) await p.sync(); };
  const g = await a.group('Heddlestone', 'Neighbourhood');
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  const pay = decodeInvite((await a.engine.invitePayload(inv))!)!;
  const gb = await b.engine.acceptPayload(pay, true);
  const gc = await c.engine.acceptPayload(pay, true);
  await all();
  const [ub, uc] = [await b.uid(), await c.uid()];
  const plan = meetingData({ title: 'Plan', when: Date.now() + HOUR, parts: MEETING_TYPES[0].parts });
  const m = await a.engine.saveItem(g, 'meeting', plan as never);
  await all();
  // Cy says yes, then no. The no replaces the yes.
  const yes = await c.engine.saveItem(gc, 'reply', { to: m, going: 'yes' });
  await all();
  assert.equal(heads(rsvps(m, await items(a))), 1);
  await c.engine.saveItem(gc, 'rsvp', { to: m, going: 'no' });
  await c.engine.removeItem(yes);
  await all();
  assert.deepEqual(rsvps(m, await items(a)).map((r) => [r.owner, r.going]), [[uc, 'no']]);

  for (const p of [a, b, c]) p.net.on = false;
  await a.engine.saveItem(g, 'came', { to: m, ids: [short(ub), short(uc)], more: 2 });
  await a.engine.saveItem(g, 'minute', { to: m, what: 'Meet at the hall' });
  await a.engine.saveItem(g, 'task', { what: 'Borrow chairs', who: ub, due: Date.now() + DAY, from: m });
  await a.engine.saveItem(g, 'meeting', { ...plan, ended: Date.now() } as never, m);
  // A member's phone cannot add to the notes, even if it tries.
  await b.engine.saveItem(gb, 'minute', { to: m, what: 'Free beer' });
  await a.sync();
  assert.equal(decided(m, await items(c)).length, 0);

  for (const p of [a, b, c]) p.net.on = true;
  await all();
  const got = await items(c);
  assert.deepEqual(decided(m, got).map((d) => d.what), ['Meet at the hall']);
  assert.deepEqual(tasksFrom(m, got).map((k) => [k.what, k.who]), [['Borrow chairs', ub]]);
  assert.deepEqual(whoCame(m, got), { ids: [short(ub), short(uc)], more: 2 });
  assert.ok(isOver(meetingOf(got.find((i) => i.id === m)! as never), Date.now()));
  assert.equal(summary({ decisions: ['Meet at the hall'], tasks: [{ what: 'Borrow chairs', who: 'Ben' }], came: 4, next: null }), '4 people came.\n\nWe decided:\n• Meet at the hall\n\nWho will do what:\n• Borrow chairs: Ben');
});
