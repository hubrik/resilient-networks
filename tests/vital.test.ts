// Emergency cards, the rescue sheet, trip details and the letter: what is shown, what is sent, and to whom.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { exportGroup, packMove, restoreMove, type Move } from '../src/lib/core/backup.ts';
import { migrate } from '../src/db/schema.ts';
import { CARD_FIELDS, cardOf, cardSign, HALF_YEAR, isStale, needsCopy, nextCheck, paperLines, phoneLines, screenLines } from '../src/lib/core/card.ts';
import { newIdentity, sealMessage } from '../src/lib/core/crypto.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { LETTER_FIELDS, looksSecret } from '../src/lib/core/letter.ts';
import { THUMB_MAX, type PetData } from '../src/lib/core/pets.ts';
import { timerSent } from '../src/lib/core/sent.ts';
import { reminders } from '../src/lib/core/plan.ts';
import { ageOf, giveSheet, gotSheets, HELP, pack, PEOPLE_MAX, refreshSheets, sentSheets, SHEET_FIELDS, sheetFor, sheetPeople, unpack, type Sheet } from '../src/lib/core/sheet.ts';
import { overdueWords, readTrip, TRIP_FIELDS, tripOf } from '../src/lib/core/trip.ts';
import { haveServer, nodeDb, phone, type Phone } from './helpers.ts';

const NOW = Date.parse('2026-12-23T20:00:00Z');
const THUMB = randomBytes((THUMB_MAX / 4) * 3).toString('base64');
const OTHER = randomBytes(300).toString('base64');
const MOSS: PetData = { what: 'Moss', type: 'Dog', hides: 'Under the bed', carer: 'Jo 604-555-0102', chip: '985112', thumb: OTHER };
const HOME: Sheet = {
  people: [{ name: 'Ana', born: '1961-03-04', sleeps: 'Upstairs', help: [HELP[0]], note: 'Slow on her feet' }, { name: 'Bo' }],
  address: '12 Elm Street', ways: 'Key under the pot', insurance: 'POLICY-77', looks: '170 cm', vehicle: 'AB1 23C', far: 'Jo 604-555-0102', photo: THUMB, checked: NOW,
};
const SECRET = ['1961', 'POLICY-77', '985112', 'Jo 604-555-0102'];
const full = (by = 'Ana') => sheetFor(HOME, [MOSS], { by, how: 'full', now: NOW });
const short = () => sheetFor(HOME, [MOSS], { by: 'Ana', how: 'short', now: NOW });

test('a card from an older version still opens, and its health card number stays off paper until chosen', () => {
  const c = cardOf({ full: 'Ana', meds: 'Metformin', health: '9876', show: true } as never);
  assert.equal(c.show, true);
  assert.deepEqual(paperLines(c, 'wallet').map(([l]) => l), ['Full name', 'Medications and doses']);
  assert.ok(!JSON.stringify([paperLines(c, 'fridge'), screenLines(c), phoneLines(c)]).includes('9876'));
  assert.ok(JSON.stringify(paperLines({ ...c, hide: { ...c.hide, fridge: [] } }, 'fridge')).includes('9876'));
});

test('the app asks for a new copy only when what is on the lock screen changed', () => {
  const c = cardOf({ full: 'Ana', meds: 'Metformin' });
  assert.equal(needsCopy(c), false, 'never copied');
  const done = { ...c, copied: cardSign(c) };
  assert.equal(needsCopy(done), false);
  assert.equal(needsCopy({ ...done, doctor: 'Dr Lee' }), false, 'not on that screen');
  assert.equal(needsCopy({ ...done, meds: 'Insulin' }), true);
});

test('cards are checked twice a year, with one reminder for the oldest', () => {
  assert.equal(isStale(NOW, NOW + HALF_YEAR - 1), false);
  assert.equal(isStale(NOW, NOW + HALF_YEAR), true);
  assert.equal(nextCheck(NOW, NOW), NOW + HALF_YEAR);
  assert.equal(nextCheck(NOW - 3 * HALF_YEAR, NOW), NOW + HALF_YEAR, 'a missed one is asked again');
  const base = { now: NOW, mine: null, others: [], kit: [], meetings: [], tasks: [], seasonal: false };
  const r = reminders({ ...base, checks: [NOW - 30 * 86400_000, NOW] });
  assert.equal(r.length, 1);
  assert.ok(Math.abs(r[0].at - (NOW - 30 * 86400_000 + HALF_YEAR)) < 86400_000);
  assert.deepEqual(reminders({ ...base, checks: [] }), []);
});

test('nothing in the app says do not resuscitate, or asks who should get what', () => {
  const words = JSON.stringify([CARD_FIELDS, LETTER_FIELDS]).toLowerCase();
  assert.ok(!/resuscitat|who gets|who should get|inherit|leave to/.test(words));
});

test('an age comes only from a birth date that is clear', () => {
  assert.equal(ageOf('1961-12-23', NOW), '65');
  assert.equal(ageOf('1961-12-25', NOW), '64');
  assert.equal(ageOf('March 4, 1961', NOW), '65');
  assert.equal(ageOf('1961', NOW), 'about 65');
  for (const x of ['', undefined, '04/03/61', 'about 40', '3026-01-01', 'last spring']) assert.equal(ageOf(x, NOW), undefined, String(x));
});

test('a sheet leaves out what others must not get, and the short one says nothing about who is frail or how to get in', () => {
  const f = JSON.stringify(full());
  for (const s of SECRET.slice(0, 3)) assert.ok(!f.includes(s), s);
  assert.ok(f.includes('65') && f.includes('Key under the pot') && f.includes(HELP[0]));
  const s = JSON.stringify(short());
  for (const x of ['Key under', HELP[0], 'Slow', 'Upstairs', 'AB1', '170', THUMB, OTHER, 'Under the bed', '65']) assert.ok(!s.includes(x), x);
  assert.ok(s.includes('Ana') && s.includes('Moss') && s.includes('12 Elm'));
});

test('every part of the largest sheet fits in one message, in any language', () => {
  const size = (data: unknown) => sealMessage(new Uint8Array(32), newIdentity(), { group: 'g'.repeat(36), epoch: 1, sender: 's'.repeat(36), id: 'i'.repeat(36) },
    { t: 'item', id: 'x'.repeat(36), kind: 'sheet', data: JSON.stringify(data), removed: false, at: NOW }).length;
  for (const ch of ['a', 'é', '犬', '"']) {
    const big: Sheet = {
      ...Object.fromEntries(SHEET_FIELDS.map((f) => [f.key, ch.repeat(f.max)])), checked: NOW, photo: THUMB,
      people: Array.from({ length: PEOPLE_MAX }, () => ({ name: ch.repeat(60), born: '1961', sleeps: ch.repeat(60), help: HELP, note: ch.repeat(200) })),
    };
    const pets = Array.from({ length: 8 }, () => ({ what: ch.repeat(40), type: 'Dog', looks: ch.repeat(200), hides: ch.repeat(150), nature: ch.repeat(300), thumb: THUMB }));
    const { main, parts } = pack(sheetFor(big, pets, { by: ch.repeat(60), how: 'full', now: NOW }));
    assert.ok(JSON.stringify(main).length <= 16_000 && size(main) <= 24_000, `${ch}: ${size(main)}`);
    assert.equal(parts.length, PEOPLE_MAX + 9);
    for (const p of parts) assert.ok(size({ of: 'i'.repeat(36), ...p }) <= 24_000, `${ch}, ${p.k}: ${size(p)}`);
  }
});

test('nonsense from a changed app does not break a sheet or a trip', () => {
  const s = unpack({ by: 5, insurance: 'x', address: ['a'], checked: 'never', parts: 'all' }, [null, { k: 'person', n: 0, d: { name: 'x'.repeat(999), help: ['<b>', HELP[1], 7], age: {} } }, { k: 'person', n: 1, d: null }, { k: 'photo', n: 0, d: { photo: '"><script>' } }]);
  assert.deepEqual([s.by, s.people.length, s.people[0].name.length, s.people[0].help, s.pets, s.address, s.insurance, s.photo, s.checked], ['', 1, 60, [HELP[1]], [], undefined, undefined, undefined, 0]);
  assert.equal(unpack(null, []).people.length, 0);
  assert.equal(readTrip('{bad'), null);
  assert.equal(tripOf({ route: '  ', other: 'x' }), null);
  assert.deepEqual(tripOf({ route: 'a'.repeat(999), vehicle: 4, extra: 'x' }), { route: 'a'.repeat(TRIP_FIELDS[0].max) });
});

test('the words for the police use what is known, and prompt for the rest', () => {
  const base = { name: 'Ana', due: 'Dec 23, 6 PM', started: 'Dec 23, noon', note: 'Hiking', heard: '' };
  const w = Object.fromEntries(overdueWords({ ...base, trip: { route: 'Pulpit Rock', health: 'Needs insulin' }, sheet: full() }));
  assert.match(w['Where they were going'], /Hiking\. Pulpit Rock/);
  assert.equal(w.Description, '65 years old, 170 cm');
  assert.equal(w['How they travelled'], 'AB1 23C');
  assert.match(w['Medical needs'], /Needs insulin\. Cannot use stairs\. Slow/);
  assert.match(Object.fromEntries(overdueWords({ ...base, note: '', trip: null }))['Clothing'], /I do not know/);
});

test('a password in the letter is noticed, and talk about passwords is not', () => {
  for (const x of ['Email, password: hunter2', 'PIN 4471', 'passcode is blue']) assert.equal(looksSecret({ accounts: x, done: {}, checked: 0 }), true, x);
  for (const x of ['Passwords are in the safe', 'Credit union, phone, power', 'Pinecrest Road 12']) assert.equal(looksSecret({ accounts: x, done: {}, checked: 0 }), false, x);
});

/** Two people connected, as the server would leave them. */
async function pair() {
  const a = await phone('Ana');
  await a.set('userId', 'ana');
  await a.db.runAsync("INSERT INTO groups (id, name, kind, created_at, state, remote_id, cursor) VALUES ('c', '', 'Connection', 1, 'active', 'rc', 9)");
  for (const u of ['ana', 'bo']) await a.db.runAsync("INSERT INTO members (group_id, user_id, role, status, name) VALUES ('c', ?, 'member', 'active', ?)", u, u);
  return a;
}
/** Leaves out what is empty, so two sheets can be compared. */
const plain = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;
const live = (p: Phone) => p.all<{ id: string; data: string }>("SELECT id, data FROM items WHERE kind = 'sheet' AND removed = 0");

test('a sheet is refused in a group, and in a connection that somehow has a third person', async () => {
  const a = await pair();
  const g = await a.group('Heddlestone');
  await assert.rejects(giveSheet(a.db, a.engine, g, full()), /one person at a time/);
  assert.deepEqual((await sheetPeople(a.db)).map((p) => p.user), ['bo']);
  await a.db.runAsync("INSERT INTO members (group_id, user_id, role, status) VALUES ('c', 'eve', 'member', 'active')");
  await assert.rejects(giveSheet(a.db, a.engine, 'c', full()), /one person at a time/);
  assert.deepEqual(await sheetPeople(a.db), []);
  assert.equal((await live(a)).length, 0);
});

test('a sheet is updated in place, made shorter, and taken back with every photo', async () => {
  const a = await pair();
  await giveSheet(a.db, a.engine, 'c', full());
  const first = await live(a);
  assert.equal(first.length, 5, 'the home, two people, a pet and a photo');
  const parts = first.map((r) => JSON.parse(r.data) as Record<string, unknown>);
  assert.deepEqual(plain(unpack(parts.find((x) => !x.of), parts.filter((x) => x.of))), plain({ ...full(), partial: false }));
  assert.equal(unpack(parts.find((x) => !x.of), []).partial, true);
  await giveSheet(a.db, a.engine, 'c', full());
  assert.deepEqual(await live(a), first, 'nothing changed, so nothing is sent');
  assert.deepEqual(Object.values(await sentSheets(a.db)).map((s) => [s.how, s.arrived]), [['full', false]]);
  await refreshSheets(a.db, a.engine, () => short());
  const after = await live(a);
  assert.equal(after.length, 4);
  assert.ok(!JSON.stringify(after).includes('Upstairs'));
  assert.ok(first.some((r) => r.id === after[0].id) && !JSON.stringify(after).includes('Key under'));
  await giveSheet(a.db, a.engine, 'c', null);
  assert.equal((await live(a)).length, 0);
  assert.ok((await a.all("SELECT data FROM items WHERE kind = 'sheet'")).every((r) => r.data === '{}'));
  assert.deepEqual(await sentSheets(a.db), {});
});

test("moving to a new phone keeps my sheet's record, and reads other people's again", async () => {
  const a = await pair();
  await giveSheet(a.db, a.engine, 'c', full());
  await a.db.runAsync("INSERT INTO items (id, group_id, kind, data, owner, at) VALUES ('theirs', 'c', 'sheet', '{}', 'bo', 1)");
  assert.ok(!(await exportGroup(a.db, 'c')).includes('Elm'));
  const b = nodeDb();
  await migrate(b);
  await restoreMove(b, JSON.parse(await packMove(a.db, 'x', null)) as Move);
  assert.deepEqual(Object.keys(await sentSheets(b)), ['c']);
  assert.deepEqual(await gotSheets(b), []);
  assert.equal((await b.getFirstAsync<{ cursor: number }>("SELECT cursor FROM groups WHERE id = 'c'"))!.cursor, 0);
});

// --- between real phones ---
const opts = { skip: haveServer ? false : 'needs a local Supabase: npm run test:server' };
const rounds = async (...ps: Phone[]) => { for (let i = 0; i < 3; i++) for (const p of ps) await p.sync(); };
async function connected() {
  const [a, b] = [await phone('Ana'), await phone('Bo')];
  const c = await a.engine.newConnection();
  await a.sync();
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(c))!)!, true);
  await rounds(b, a);
  const at = async (p: Phone) => (await p.one("SELECT id FROM groups WHERE kind = 'Connection'"))!.id as string;
  return { a, b, ga: await at(a), gb: await at(b) };
}

test('a sheet arrives, says so, changes, and goes when it is taken back', opts, async () => {
  const { a, b, ga } = await connected();
  await giveSheet(a.db, a.engine, ga, full());
  await a.sync();
  assert.equal((await sentSheets(a.db))[ga].arrived, false);
  await rounds(b, a);
  const [got] = await gotSheets(b.db);
  assert.deepEqual([got.sheet.photo, got.sheet.pets[0].photo, got.sheet.ways], [THUMB, OTHER, 'Key under the pot']);
  assert.equal((await sentSheets(a.db))[ga].arrived, true);
  assert.deepEqual(await sentSheets(b.db), {}, 'Bo has sent nothing');
  await giveSheet(a.db, a.engine, ga, short());
  assert.equal((await sentSheets(a.db))[ga].arrived, false, 'the new one has not arrived yet');
  await rounds(a, b);
  assert.ok(!JSON.stringify(await gotSheets(b.db)).includes('Key under'));
  assert.equal((await sentSheets(a.db))[ga].arrived, true);
  await giveSheet(a.db, a.engine, ga, null);
  await rounds(a, b);
  assert.deepEqual(await gotSheets(b.db), []);
  assert.ok(!JSON.stringify(await b.all('SELECT data FROM items')).includes('Elm'));
});

test('ending the connection takes the sheet away', opts, async () => {
  const { a, b, ga } = await connected();
  await giveSheet(a.db, a.engine, ga, full());
  await rounds(a, b);
  assert.equal((await gotSheets(b.db)).length, 1);
  await a.engine.disconnect(await b.uid());
  await rounds(a, b);
  assert.ok(!JSON.stringify(await b.all('SELECT data FROM items')).includes('Elm'));
});

test('a phone ignores a sheet that a changed app sends to a group', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Bo')];
  const g = await a.group('Heddlestone');
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  await rounds(b, a);
  // Ana's phone is made to think the group is a connection.
  await a.db.runAsync("UPDATE groups SET kind = 'Connection' WHERE id = ?", g);
  await a.engine.saveItem(g, 'sheet', { by: 'Ana', address: '12 Elm Street' });
  await rounds(a, b);
  assert.deepEqual(await b.all("SELECT * FROM items WHERE kind IN ('sheet', 'got')"), []);
});

test('trip details go with a timed check-in, stay out of groups that hide members, and go when it ends', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Bo')];
  for (const [n, kind] of [['Elm', 'Neighbourhood'], ['Town', 'City or region']]) {
    const inv = await a.engine.invite(await a.group(n, kind), { inPerson: true });
    await a.sync();
    await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
    await rounds(b, a);
  }
  // Bo sets out. Ana organizes both groups, so she gets both timers.
  await b.db.runAsync('UPDATE groups SET share_status = 1');
  await b.engine.startTimer(Date.now() + 3600_000, 'Hiking', { route: 'Pulpit Rock' });
  const at = JSON.parse((await b.one("SELECT value FROM settings WHERE key = 'timer'"))!.value).at as number;
  assert.equal(await timerSent(b.db, at), false, 'not sent until it is');
  await rounds(b, a);
  assert.equal(await timerSent(b.db, at), true);
  const trips = () => a.all<{ name: string; trip: string }>('SELECT g.name, t.trip FROM timers t JOIN groups g ON g.id = t.group_id ORDER BY g.name');
  assert.deepEqual((await trips()).map((r) => [r.name, r.trip]), [['Elm', '{"route":"Pulpit Rock"}'], ['Town', '']]);
  await b.engine.endTimer();
  await rounds(b, a);
  assert.ok((await trips()).every((r) => r.trip === ''));
});
