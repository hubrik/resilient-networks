// Phone to phone over a slow link: frames and the exchange (src/lib/core/nearby.ts).
import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeInvite } from '../src/lib/core/invite.ts';
import { exchange, guest, host, MIN_FRAME, newSession, reassembler, toFrames, type NearbyMessage, type RelayEngine } from '../src/lib/core/nearby.ts';
import type { Carried } from '../src/lib/core/engine.ts';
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

test('unfinished messages are capped, and the newest still gets through', () => {
  const got: NearbyMessage[] = [];
  const put = reassembler(1, (m) => got.push(m));
  const first = toFrames(1, 0, offer, 100);
  put(first[0]);
  for (let seq = 1; seq <= 8; seq++) put(toFrames(1, seq, offer, 100)[0]);
  for (const f of first.slice(1)) put(f); // its first piece was dropped to make room
  assert.equal(got.length, 0);
  for (const f of toFrames(1, 9, offer, 100)) put(f);
  assert.equal(got.length, 1);
});

test('a session id is read from the right bytes of a shared buffer', () => {
  const pool = new Uint8Array([9, 9, 9, 9, 1, 2, 3, 4]);
  assert.equal(newSession(() => pool.subarray(4)), 0x01020304);
});

// The exchange itself, with a pretend engine, so these need no server.
const item = (i: number, size: number) => ({ g: 'g', s: 's', i: String(i), e: 1, b: 'x'.repeat(size), x: null }) as Carried;
function pretend(holds: Carried[] = []) {
  const taken: Carried[] = [];
  const calls = { want: 0, take: 0 };
  const engine: RelayEngine = {
    relayOffer: async () => ({ v: 1, salt: 's', have: holds.map((c) => c.i) }),
    relayWant: async (o) => (calls.want++, o.have.filter((i) => !taken.some((c) => c.i === i))),
    relayGive: async (_, want) => holds.filter((c) => want.includes(c.i)),
    relayTake: async (items) => (calls.take++, taken.push(...items), { opened: 0, kept: items.length }),
  };
  return { engine, taken, calls };
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** Joins a guest to a host. `carry` runs for each frame, and may wait or throw. */
function join(x: RelayEngine, y: RelayEngine, o: { quietMs?: number; maxMs?: number; frameSize?: number }, carry: () => Promise<void> = async () => {}) {
  const g = guest(x, async (f) => { await carry(); toHost(f); }, { session: 5, frameSize: MIN_FRAME, ...o });
  const toHost = host(y, async (f) => { await carry(); g.onFrame(f); }, o);
  return g.run();
}

test('200 KB of envelopes crosses in the smallest Bluetooth writes', async () => {
  const [a, b] = [pretend(Array.from({ length: 10 }, (_, i) => item(i, 20_000))), pretend([item(99, 24_000)])];
  const r = await join(a.engine, b.engine, {});
  assert.deepEqual(r, { opened: 0, kept: 1, gave: 10, complete: true });
  assert.equal(b.taken.length, 10);
});

test('a slow link is not cut off while data still moves', async () => {
  const [a, b] = [pretend([item(1, 2000)]), pretend()];
  const began = Date.now();
  const r = await join(a.engine, b.engine, { quietMs: 100, frameSize: 60 }, () => wait(5));
  assert.ok(Date.now() - began > 150, 'it took longer than the quiet limit');
  assert.equal(r.complete, true);
  assert.equal(b.taken.length, 1);
});

test('when the link drops part way, what arrived is kept and the next meeting sends the rest', async () => {
  const [a, b] = [pretend(Array.from({ length: 6 }, (_, i) => item(i, 7000))), pretend()];
  const r = await join(a.engine, b.engine, { quietMs: 50, frameSize: 200 }, async () => { if (b.taken.length === 3) throw new Error('link dropped'); });
  assert.equal(r.complete, false);
  assert.equal(b.taken.length, 3);
  const again = await join(a.engine, b.engine, { frameSize: 200 });
  assert.equal(again.gave, 3, 'only the rest');
  assert.equal(b.taken.length, 6);
});

test('a dead link rejects once, with nothing left unhandled', async () => {
  const stray: unknown[] = [];
  const note = (e: unknown) => stray.push(e);
  process.on('unhandledRejection', note);
  try {
    await assert.rejects(exchange(pretend().engine, async () => { throw new Error('link dropped'); }, { quietMs: 20 }).start(), /link dropped/);
    await assert.rejects(exchange(pretend().engine, async () => {}, { quietMs: 20 }).start(), /timed out/);
    // Fails while its own offer is still going out.
    const ex = exchange(pretend().engine, () => wait(40), { quietMs: 10 });
    await assert.rejects(ex.start(), /timed out/);
    await wait(60);
    assert.deepEqual(stray, []);
  } finally {
    process.off('unhandledRejection', note);
  }
});

test('repeat offers are answered once, nothing is taken after the end, and no phone can hold a link forever', async () => {
  const a = pretend();
  const ex = exchange(a.engine, async () => {}, { quietMs: 1000, maxMs: 60 });
  const run = ex.start();
  const chatter = setInterval(() => ex.handle({ t: 'offer', offer: { v: 1, salt: 's', have: [] } }), 5);
  await assert.rejects(run, /too long/);
  clearInterval(chatter);
  assert.equal(a.calls.want, 1);
  ex.handle({ t: 'give', items: [item(1, 10)] });
  await wait(5);
  assert.equal(a.calls.take, 0);
});

test('late frames do not start a finished session again', async () => {
  const b = pretend();
  let sent = 0;
  const onWrite = host(b.engine, async () => { sent++; }, { quietMs: 20 });
  const frame = toFrames(3, 0, { t: 'offer', offer: { v: 1, salt: 's', have: [] } }, 200)[0];
  onWrite(frame);
  await wait(60);
  const before = sent;
  assert.ok(before > 0);
  onWrite(frame);
  await wait(10);
  assert.equal(sent, before);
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
  ex[0] = exchange(x.engine, link(() => intoY), { quietMs: 20_000 });
  ex[1] = exchange(y.engine, link(() => intoX), { quietMs: 20_000 });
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
  const onWrite = host(a.engine, async (f) => { await tick(); for (const l of listeners) l(f); }, { onDone: (r) => hostDone.push(r), quietMs: 20_000 });
  const toHost = async (f: Uint8Array) => { await tick(); onWrite(f); };
  const gb = guest(b.engine, toHost, { session: 1, frameSize: MIN_FRAME, quietMs: 20_000 });
  const gc = guest(c.engine, toHost, { session: 2, frameSize: 185, quietMs: 20_000 });
  listeners.push(gb.onFrame, gc.onFrame);
  const [rb, rc] = await Promise.all([gb.run(), gc.run()]);
  assert.equal(rb.opened, 1, 'Ben got Ana');
  assert.equal(rc.opened, 1, 'Cy got Ana');
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(hostDone.length, 2);
  const statuses = await a.all('SELECT status FROM checkins WHERE user_id IN (?, ?) ORDER BY status', await b.uid(), await c.uid());
  assert.deepEqual(statuses.map((r) => r.status), ['help', 'safe']);
});
