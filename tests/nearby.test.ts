// Phone to phone over a slow link: frames and the exchange (src/lib/core/nearby.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { exchange, guest, host, MIN_FRAME, reassembler, toFrames, type NearbyMessage } from '../src/lib/core/nearby.ts';
import { haveServer, phone, type Phone } from './helpers.ts';

const offer: NearbyMessage = { t: 'offer', offer: { v: 1, salt: 'c2FsdA', have: Array.from({ length: 40 }, (_, i) => `tag-${i}-é🙂`) } };

test('a message survives being cut into the smallest Bluetooth writes, in any order', () => {
  const frames = toFrames(7, 3, offer, MIN_FRAME);
  assert.ok(frames.length > 50 && frames.every((f) => f.length <= MIN_FRAME));
  const got: NearbyMessage[] = [];
  const put = reassembler(7, (m) => got.push(m));
  for (const f of [...frames].reverse()) put(f);
  for (const f of frames) put(f); // repeats change nothing
  assert.deepEqual(got, [offer]);
});

test('frames for another session, or damaged ones, are ignored', () => {
  const got: NearbyMessage[] = [];
  const put = reassembler(1, (m) => got.push(m));
  for (const f of toFrames(2, 0, offer, 100)) put(f);
  put(new Uint8Array([0, 0, 0, 1, 0, 0, 0, 9, 0, 3])); // piece 9 of 3
  put(new Uint8Array(3));
  const bad = toFrames(1, 5, offer, 100);
  bad[0][20] ^= 0xff; // breaks the text
  for (const f of bad) put(f);
  assert.deepEqual(got, []);
  for (const f of toFrames(1, 6, offer, 100)) put(f);
  assert.equal(got.length, 1);
});

const opts = { skip: haveServer ? false : 'no local Supabase configured' };
const rounds = async (...ps: Phone[]) => { for (let i = 0; i < 2; i++) for (const p of ps) await p.sync(); };

/** Two phones joined by a pretend radio that carries tiny frames, one at a time. */
async function overTheAir(x: Phone, y: Phone, frame = MIN_FRAME) {
  const session = 0xbeef;
  let seq = 0;
  const link = (to: () => (f: Uint8Array) => void) => async (m: NearbyMessage) => {
    for (const f of toFrames(session, seq++, m, frame)) {
      await new Promise((r) => setTimeout(r, 0));
      to()(f);
    }
  };
  const ex: ReturnType<typeof exchange>[] = [];
  const intoX = reassembler(session, (m) => ex[0].handle(m));
  const intoY = reassembler(session, (m) => ex[1].handle(m));
  ex[0] = exchange(x.engine, link(() => intoY), { timeoutMs: 20_000 });
  ex[1] = exchange(y.engine, link(() => intoX), { timeoutMs: 20_000 });
  return Promise.all([ex[0].start(), ex[1].start()]);
}

test('two phones trade check-ins over a slow link with no server', opts, async () => {
  const [a, b] = [await phone('Ana'), await phone('Ben')];
  const g = await a.group('Heddlestone');
  const inv = await a.engine.invite(g, { inPerson: true });
  await a.sync();
  await b.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
  await rounds(b, a, b, a);
  a.net.on = b.net.on = false;
  await a.say('checkin', 'Safe at the hall');
  await b.say('help', 'Need a ride');
  const [ra, rb] = await overTheAir(a, b);
  assert.deepEqual([ra.opened, rb.opened], [1, 1], 'each read the other one');
  assert.equal((await a.one('SELECT status FROM checkins WHERE user_id = ?', await b.uid()))!.status, 'help');
  assert.equal((await b.one('SELECT message FROM checkins WHERE user_id = ?', await a.uid()))!.message, 'Safe at the hall');
  const [again] = await overTheAir(a, b, 180);
  assert.equal(again.gave, 0, 'meeting again sends nothing new');
});

test('one phone hosts two others at once; replies reach only the phone they are for', opts, async () => {
  const [a, b, c] = [await phone('Ana'), await phone('Ben'), await phone('Cy')];
  const g = await a.group('Heddlestone');
  for (const p of [b, c]) {
    const inv = await a.engine.invite(g, { inPerson: true });
    await a.sync();
    await p.engine.acceptPayload(decodeInvite((await a.engine.invitePayload(inv))!)!, true);
    await rounds(p, a, p, a);
  }
  await rounds(a, b, c);
  a.net.on = b.net.on = c.net.on = false;
  await a.say('checkin', 'Safe at the hall');
  await b.say('help', 'Need a ride');
  await c.say('checkin', 'At home');
  const tick = () => new Promise((r) => setTimeout(r, 0));
  // Notifications from the host go to every connected phone.
  const listeners: ((f: Uint8Array) => void)[] = [];
  const hostDone: unknown[] = [];
  const onWrite = host(a.engine, async (f) => { await tick(); for (const l of listeners) l(f); }, { onDone: (r) => hostDone.push(r), timeoutMs: 20_000 });
  const toHost = async (f: Uint8Array) => { await tick(); onWrite(f); };
  const gb = guest(b.engine, toHost, { session: 1, frameSize: MIN_FRAME, timeoutMs: 20_000 });
  const gc = guest(c.engine, toHost, { session: 2, frameSize: 185, timeoutMs: 20_000 });
  listeners.push(gb.onFrame, gc.onFrame);
  const [rb, rc] = await Promise.all([gb.run(), gc.run()]);
  assert.equal(rb.opened, 1, 'Ben got Ana');
  assert.equal(rc.opened, 1, 'Cy got Ana');
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(hostDone.length, 2);
  const statuses = await a.all('SELECT status FROM checkins WHERE user_id IN (?, ?) ORDER BY status', await b.uid(), await c.uid());
  assert.deepEqual(statuses.map((r) => r.status), ['help', 'safe']);
});
