// Phone to phone: sealed envelopes passed between phones with no server
// (docs/phone-to-phone.md). Groups are set up against the local Supabase first,
// because joining still needs it; then every phone goes offline.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { encode } from 'uqr';
import { decodeCarried, encodeCarried } from '../src/lib/core/engine.ts';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const DB_URL = process.env.TEST_SUPABASE_DB ?? '';
const sql = (q: string) => execFileSync('psql', [DB_URL, '-Atc', q], { encoding: 'utf8' }).trim();
const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const rounds = async (...ps: Phone[]) => { for (let i = 0; i < 2; i++) for (const p of ps) await p.sync(); };

async function together(host: Phone, others: Phone[]) {
  const g = await host.group('Heddlestone');
  const inv = await host.engine.invite(g, { inPerson: true });
  await host.sync();
  const payload = decodeInvite((await host.engine.invitePayload(inv))!)!;
  for (const o of others) await o.engine.acceptPayload(payload, true);
  await rounds(...others, host);
  await rounds(...others, host);
  return (await host.one('SELECT remote_id FROM groups WHERE id = ?', g))!.remote_id as string;
}
/** Two phones side by side: each offers, asks for what it lacks, and takes it. */
async function meet(x: Phone, y: Phone) {
  for (const [from, to] of [[x, y], [y, x]]) {
    const offer = await from.engine.relayOffer();
    const want = await to.engine.relayWant(offer);
    await to.engine.relayTake(await from.engine.relayGive(offer.salt, want));
  }
}
const statusOf = async (p: Phone, user: string) => (await p.one('SELECT status, message FROM checkins WHERE user_id = ?', user)) as { status: string; message: string } | null;

test('a call for help crosses a chain of phones with no server, carried by a stranger', opts, async () => {
  const [a, b, c, d] = [await phone('Ana'), await phone('Ben'), await phone('Cy'), await phone('Dee')];
  const rid = await together(a, [b, c]);
  await d.engine.ensureUser(); // Dee is not in the group
  await d.set('carryForOthers', true);
  for (const p of [a, b, c, d]) p.net.on = false;

  await b.say('help', 'Trapped by the bridge');
  await meet(b, d);
  assert.equal(await statusOf(d, await b.uid()), null, 'Dee carries it, but cannot read it');
  assert.equal((await d.all('SELECT * FROM relay')).length, 1);
  await meet(d, c);
  assert.deepEqual({ ...(await statusOf(c, await b.uid()))! }, { status: 'help', message: 'Trapped by the bridge' }, 'Cy reads it, never having met Ben');

  // Cy passes it on too: Ana gets it from Cy.
  await meet(c, a);
  assert.equal((await statusOf(a, await b.uid()))!.status, 'help');

  // Dee reaches the internet first and hands it in. Nobody else has been online.
  const id = (await b.one('SELECT uid FROM outbox'))!.uid as string;
  const copies = () => sql(`select count(*) from public.envelopes where group_id = '${rid}' and id = '${id}'`);
  assert.equal(copies(), '0');
  d.net.on = true;
  await d.sync();
  assert.equal(copies(), '1');

  // When Ben gets online it is still one message, not two.
  b.net.on = true;
  await b.sync();
  assert.equal(copies(), '1');
  assert.equal((await b.one('SELECT done FROM outbox'))!.done, 1, 'and Ben’s phone knows it went out');
});

test('phone to phone: nothing is carried for strangers unless allowed, and offers cannot be linked', opts, async () => {
  const [a, b, d] = [await phone('Ana'), await phone('Ben'), await phone('Dee')];
  await together(a, [b]);
  await d.engine.ensureUser();
  for (const p of [a, b, d]) p.net.on = false;
  await b.say('checkin', 'All fine here');
  await meet(b, d);
  assert.equal((await d.all('SELECT * FROM relay')).length, 0, 'carrying for others is off by default');

  const [one, two] = [await b.engine.relayOffer(), await b.engine.relayOffer()];
  assert.equal(one.have.length, 1);
  assert.notEqual(one.have[0], two.have[0], 'the same message looks different in each exchange');

  // Handing over a changed envelope gets it nowhere.
  const [item] = await b.engine.relayGive(one.salt, one.have);
  const forged = { ...item, b: item.b.slice(0, -4) + (item.b.endsWith('AAAA') ? 'BBBB' : 'AAAA') };
  await a.engine.relayTake([forged]);
  assert.equal(await statusOf(a, await b.uid()), null, 'a changed message is never read');
  await a.engine.relayTake([item]);
  assert.equal((await statusOf(a, await b.uid()))!.message, 'All fine here');
});

test('news from the server is passed on to phones that have no connection', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  await together(a, [b, c]);
  await b.say('help', 'Need water');
  await b.sync();
  await a.sync(); // Ana is online and hears it
  c.net.on = false; // Cy never gets online
  await meet(a, c);
  assert.equal((await statusOf(c, await b.uid()))!.message, 'Need water');
});

test('with no signal, a check-in fits in a QR code and can be scanned from it', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  await together(a, [b]);
  for (const p of [a, b]) p.net.on = false;
  await b.say('help', 'x'.repeat(500)); // the longest message the app allows
  const text = encodeCarried(await b.engine.relayPack());
  assert.ok(text.length < 2900, `fits a QR code (${text.length} characters)`);
  assert.doesNotThrow(() => encode(text, { ecc: 'L' }));
  const r = await a.engine.relayTake(decodeCarried(text)!, { carry: true });
  assert.equal(r.opened, 1);
  assert.equal((await statusOf(a, await b.uid()))!.status, 'help');
  assert.equal(decodeCarried('hello'), null);
});

test('with a big backlog, check-ins and calls for help are asked for first', async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const add = (n: number, prio: number) => a.db.runAsync(
    'INSERT INTO relay (digest, group_id, sender, id, epoch, body, at, prio) VALUES (?, ?, ?, ?, 1, ?, ?, ?)',
    `d${n}`, 'g', 's', String(n), 'x', Date.now() - n, prio,
  );
  for (let n = 0; n < 700; n++) await add(n, 0);
  await add(700, 1); // the oldest, but a call for help
  const offer = await a.engine.relayOffer();
  const want = await b.engine.relayWant(offer);
  assert.equal(want.length, 500);
  const [first] = await a.engine.relayGive(offer.salt, want);
  assert.equal(first.i, '700');
});
