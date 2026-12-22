// Linked groups: only numbers go up, only when the smaller group turned it on, and an organizer passes news down.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { FEWEST, count, linksTo, received, sum, toPass } from '../src/lib/core/links.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const HOUR = 3600_000;
const NOW = Date.UTC(2027, 0, 5);
const opts = { skip: haveServer ? false : 'needs a local Supabase: npm run test:server' };

test('totals count fresh answers, and say nothing about a very small group', () => {
  const p = (status: string | null, ago = 1) => ({ status, at: status ? NOW - ago * HOUR : null });
  const five = [p('safe'), p('help'), p('safe', 72), p('auto'), p(null)];
  assert.deepEqual(count(five, null, NOW), { safe: 1, help: 1, waiting: 3 }, 'an old answer and an opened Emergency are not “safe”');
  assert.deepEqual(count(five, NOW - HOUR / 2, NOW), { safe: 0, help: 0, waiting: 5 }, 'only answers since everyone was asked');
  assert.deepEqual(count(five, NOW - 100 * HOUR, NOW), { safe: 1, help: 1, waiting: 3 }, 'a question that closed long ago does not make old answers count');
  assert.equal(count(five.slice(0, FEWEST - 1), null, NOW), null);
});

test('what arrives is checked, counted once for each group, and never ranked', () => {
  const item = (from: string, name: string, n: object, at = NOW, owner = 'x') => ({ owner, at, data: { from, name, safe: 1, help: 0, waiting: 0, ...n } });
  const all = received([
    item('l1', 'Oak', { safe: 90 }), item('l2', 'Elm', { safe: 2 }), item('l2', 'Elm', { safe: 3 }, NOW - 5, 'y'), item('l3', 'Pine', { help: 1 }),
    item('l4', 'Bad', { safe: -1 }), item('l5', 'Bad', { help: '3' }), item('l6', '', {}), item('l7', 'Old', {}, NOW - 8 * 24 * HOUR), { owner: 'z', at: NOW, data: {} },
  ], NOW);
  assert.deepEqual(all.map((s) => s.name), ['Pine', 'Elm', 'Oak']);
  assert.deepEqual(sum(all), { safe: 93, help: 1, waiting: 0 });
  assert.ok(linksTo('Neighbourhood', 'Community') && linksTo('Community', 'City or region') && !linksTo('Community', 'Neighbourhood'));
  for (const k of ['Family', 'Organization', 'Connection']) assert.ok(!linksTo(k, 'City or region'), `${k} never sends numbers up`);
});

test('a neighbourhood sends its community numbers and nothing else, only while it wants to', opts, async () => {
  const [a, b, city, c2] = [await phone('Ana Privatename'), await phone('Ben Privatename'), await phone('Mayor'), await phone('Resident')];
  const rounds = async (...ps: Phone[]) => { for (let i = 0; i < 3; i++) for (const p of ps) await p.sync(); };
  const join = async (host: Phone, g: string, ...ps: Phone[]) => {
    const pay = decodeInvite((await host.engine.invitePayload(await host.engine.invite(g)))!)!;
    await host.sync();
    const ids: string[] = [];
    for (const p of ps) ids.push(await p.engine.acceptPayload(pay, false));
    await rounds(...ps, host);
    return ids;
  };
  const elm = await a.group('Elm');
  const [elmB] = await join(a, elm, b);
  for (const name of ['Rose Papername', 'Sam Papername', 'Tess Papername']) await a.engine.savePaper(elm, { name, phone: '250 555 0111', buddy: '', note: '' });
  const nelson = await city.group('Nelson', 'City or region');
  const [cityA] = await join(city, nelson, a, c2);
  const news = async (g: string) => (await a.all("SELECT * FROM items WHERE kind = 'notice' AND removed = 0 AND group_id = ?", g)).map((r) => ({ ...r, data: JSON.parse(r.data) })) as never[];
  const down = async (no: string[] = []) => toPass(await news(cityA), await news(elm), no, Date.now());
  const totals = async (p: Phone) => (await p.all("SELECT data FROM items WHERE kind = 'total' AND removed = 0 AND owner != ''")).map((r) => JSON.parse(r.data));

  // Linking alone sends nothing. A member cannot link, and the wrong way round is refused.
  await a.engine.linkTo(elm, cityA);
  await assert.rejects(b.engine.linkTo(elmB, elmB));
  await rounds(a, city, b);
  assert.deepEqual(await totals(city), []);

  const link = (await a.one("SELECT id FROM items WHERE kind = 'link' AND removed = 0"))!;
  await a.engine.sendTotals(elm, link.id, true);
  await b.say('help', 'My leg, at 12 Elm');
  await rounds(b, a, city, c2, b);
  const got = await totals(city);
  assert.equal(got.length, 1);
  assert.deepEqual(got[0], { from: link.id, name: 'Elm', safe: 0, help: 1, waiting: 4 }, 'these fields, and no others');
  // Nothing about the people of Elm is on the city's phones, apart from Ana, who joined the city.
  const dump = async (p: Phone) => JSON.stringify(await Promise.all(['items', 'members', 'checkins', 'paper', 'setup', 'people'].map((t) => p.all(`SELECT * FROM ${t}`))));
  for (const secret of ['Ben Privatename', 'Papername', '555 0111', 'My leg', await b.uid()]) assert.ok(!(await dump(city)).includes(secret), secret);
  assert.deepEqual(await totals(c2), [], 'in a city, residents do not see the totals');
  // Everyone in Elm can see that it was turned on.
  assert.ok((await b.all("SELECT data FROM items WHERE kind = 'log'")).some((r) => r.data.includes('Started sending totals to Nelson')));

  // The numbers follow, and are not sent again when nothing changed.
  const at = (await a.one("SELECT at FROM items WHERE kind = 'total'"))!.at;
  await a.sync();
  assert.equal((await a.one("SELECT at FROM items WHERE kind = 'total'"))!.at, at);
  await b.say('checkin', '');
  await rounds(b, a, city);
  assert.deepEqual((await totals(city)).map((t) => [t.safe, t.help]), [[1, 0]]);

  // News comes down when an organizer chooses to pass it on, once.
  await city.engine.saveItem(nelson, 'notice', { what: 'Cooling rooms open\nAt the library', title: 'Cooling rooms open', type: 'update', posted: Date.now() });
  await rounds(city, a, b);
  const [first, ...more] = await down();
  assert.deepEqual([first.post.title, more.length], ['Cooling rooms open', 0]);
  assert.deepEqual(await down([first.key]), [], 'turned down');
  assert.equal((await b.all("SELECT * FROM items WHERE kind = 'notice'")).length, 0, 'nothing passes by itself');
  await a.engine.saveItem(elm, 'notice', { what: 'Cooling rooms open', from: 'Nelson', source: first.key });
  assert.deepEqual(await down(), []);

  // Turned off, the numbers are taken back. So they are when the link ends, or the organizer steps down.
  await a.engine.sendTotals(elm, link.id, false);
  await rounds(a, city);
  assert.deepEqual(await totals(city), []);
  await a.engine.sendTotals(elm, link.id, true);
  await rounds(a, city);
  assert.equal((await totals(city)).length, 1);
  await a.engine.unlink(elm, link.id);
  await rounds(a, city);
  assert.deepEqual(await totals(city), []);
  await a.engine.linkTo(elm, cityA);
  await a.engine.sendTotals(elm, (await a.one("SELECT id FROM items WHERE kind = 'link' AND removed = 0"))!.id, true);
  await a.engine.makeOrganizer(elm, await b.uid());
  await rounds(a, city, b);
  assert.equal((await totals(city)).length, 1);
  await a.engine.stepDown(elm);
  await rounds(a, city);
  assert.deepEqual(await totals(city), []);
});

test('a colleague cannot redirect totals from another organizer’s phone, and totals go when their sender leaves', opts, async () => {
  const [a, b, nelson, other] = [await phone('Ana'), await phone('Ben'), await phone('Nelson mayor'), await phone('Other mayor')];
  const rounds = async (...ps: Phone[]) => { for (let i = 0; i < 3; i++) for (const p of ps) await p.sync(); };
  const join = async (host: Phone, g: string, p: Phone) => {
    const pay = decodeInvite((await host.engine.invitePayload(await host.engine.invite(g)))!)!;
    await host.sync();
    const id = await p.engine.acceptPayload(pay, false);
    await rounds(p, host);
    return id;
  };
  const elm = await a.group('Elm');
  const elmB = await join(a, elm, b);
  await a.engine.makeOrganizer(elm, await b.uid());
  for (const name of ['P1', 'P2', 'P3']) await a.engine.savePaper(elm, { name, phone: '', buddy: '', note: '' });
  const [n, o] = [await nelson.group('Nelson', 'City or region'), await other.group('Othertown', 'City or region')];
  const [nA, oA] = [await join(nelson, n, a), await join(other, o, a)];
  await rounds(a, b);
  const remote = async (id: string) => (await a.one('SELECT remote_id FROM groups WHERE id = ?', id))!.remote_id as string;
  const totals = async (p: Phone) => (await p.all("SELECT id FROM items WHERE kind = 'total' AND removed = 0 AND owner != ''")).length;
  const log = async () => (await b.all("SELECT data FROM items WHERE kind = 'log'")).map((r) => JSON.parse(r.data).what as string).filter((w) => /otals/.test(w));

  await a.engine.linkTo(elm, nA);
  const link = (await a.one("SELECT id FROM items WHERE kind = 'link'"))!.id as string;
  await a.engine.sendTotals(elm, link, true);
  await rounds(a, b, nelson, other);
  assert.deepEqual([await totals(nelson), await totals(other)], [1, 0]);

  // Ben, with a changed app, points the link at the other town and keeps the old name on it.
  await b.engine.saveItem(elmB, 'link', { what: 'Nelson', to: await remote(oA), totals: true }, link);
  await rounds(b, a, nelson, other);
  assert.deepEqual([await totals(nelson), await totals(other)], [0, 0], 'taken back from Nelson, and not sent on');
  // Ana can say no, and later yes. The record then names the group as Ana's phone knows it.
  await a.engine.answerTotals(elm, link, false);
  await rounds(a, b, other);
  assert.equal(await totals(other), 0);
  await a.engine.answerTotals(elm, link, true);
  await rounds(a, b, other);
  assert.equal(await totals(other), 1);
  assert.deepEqual((await log()).sort(), ['Chose not to send totals to Othertown from their phone', 'Started sending totals to Nelson: only numbers, no names', 'Started sending totals to Othertown: only numbers, no names']);

  // Ana leaves the other town: its phones drop what she sent, also when they read everything again.
  await a.engine.leave(oA);
  await rounds(a, other);
  assert.equal(await totals(other), 0);
  await other.db.runAsync('UPDATE groups SET cursor = 0');
  await rounds(other);
  assert.equal(await totals(other), 0);
});
