// Phone to phone over a slow link such as Bluetooth (docs/phone-to-phone.md).
// No React or native code here, so the tests run it in Node.
//
// - Frames: a message cut into pieces that fit one Bluetooth write, each
//   tagged with the session it belongs to, so a phone talking to several
//   others at once never mixes them up.
// - Exchange: the four steps of engine.relay* (offer, want, give, take) run in
//   both directions at once over one link.
import type { Carried, RelayOffer } from './engine.ts';

/** The smallest write every phone allows (23 byte MTU minus 3). Larger once the phones agree on more. */
export const MIN_FRAME = 20;
const HEADER = 10;
const MAX_MESSAGE = 512_000;
const MAX_PIECES = 4096;

export type NearbyMessage =
  | { t: 'offer'; offer: RelayOffer }
  | { t: 'want'; salt: string; want: string[] }
  | { t: 'give'; items: Carried[] };

const enc = new TextEncoder();
const dec = new TextDecoder();

/** Cuts a message into frames of at most `frameSize` bytes: session (4), message number (2), piece (2), pieces (2), data. */
export function toFrames(session: number, seq: number, message: NearbyMessage, frameSize: number): Uint8Array[] {
  const data = enc.encode(JSON.stringify(message));
  if (data.length > MAX_MESSAGE) throw new Error('message too big');
  const room = Math.max(1, frameSize - HEADER);
  const count = Math.max(1, Math.ceil(data.length / room));
  if (count > MAX_PIECES) throw new Error('message too big');
  const out: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const piece = data.subarray(i * room, (i + 1) * room);
    const f = new Uint8Array(HEADER + piece.length);
    const v = new DataView(f.buffer);
    v.setUint32(0, session >>> 0);
    v.setUint16(4, seq & 0xffff);
    v.setUint16(6, i);
    v.setUint16(8, count);
    f.set(piece, HEADER);
    out.push(f);
  }
  return out;
}

/** Puts frames back together. Ignores frames for other sessions, repeats, and anything malformed. */
export function reassembler(session: number, onMessage: (m: NearbyMessage) => void) {
  const parts = new Map<number, { count: number; got: Map<number, Uint8Array>; size: number }>();
  const finished = new Set<number>();
  return (frame: Uint8Array) => {
    if (frame.length < HEADER) return;
    const v = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
    if (v.getUint32(0) !== session >>> 0) return;
    const [seq, index, count] = [v.getUint16(4), v.getUint16(6), v.getUint16(8)];
    if (!count || count > MAX_PIECES || index >= count || finished.has(seq)) return;
    let p = parts.get(seq);
    if (!p) parts.set(seq, (p = { count, got: new Map(), size: 0 }));
    if (p.count !== count || p.got.has(index)) return;
    const piece = frame.slice(HEADER);
    p.size += piece.length;
    if (p.size > MAX_MESSAGE) return parts.delete(seq);
    p.got.set(index, piece);
    if (p.got.size < count) return;
    parts.delete(seq);
    finished.add(seq);
    const all = new Uint8Array(p.size);
    let at = 0;
    for (let i = 0; i < count; i++) {
      all.set(p.got.get(i)!, at);
      at += p.got.get(i)!.length;
    }
    try {
      const m = JSON.parse(dec.decode(all)) as NearbyMessage;
      if (m && typeof m === 'object' && ['offer', 'want', 'give'].includes(m.t)) onMessage(m);
    } catch {
      // not ours, or damaged on the way: the next meeting tries again
    }
  };
}

/** The part of the engine an exchange needs. */
export type RelayEngine = {
  relayOffer(): Promise<RelayOffer>;
  relayWant(offer: RelayOffer): Promise<string[]>;
  relayGive(salt: string, want: string[], maxBytes?: number): Promise<Carried[]>;
  relayTake(items: Carried[]): Promise<{ opened: number; kept: number }>;
};

export type ExchangeResult = { opened: number; kept: number; gave: number };

/**
 * One exchange with one phone, run the same way on both. Each side sends its
 * offer, answers the other's offer with what it lacks, and gives what was asked
 * for. Settles when both have given; rejects after `timeoutMs`.
 */
export function exchange(engine: RelayEngine, send: (m: NearbyMessage) => Promise<void>, o: { maxBytes?: number; timeoutMs?: number } = {}) {
  const result: ExchangeResult = { opened: 0, kept: 0, gave: 0 };
  let gave = false;
  let got = false;
  let settle!: (r: ExchangeResult) => void;
  let fail!: (e: Error) => void;
  const done = new Promise<ExchangeResult>((res, rej) => {
    settle = res;
    fail = rej;
  });
  const timer = setTimeout(() => fail(new Error('timed out')), o.timeoutMs ?? 30_000);
  const finish = () => {
    if (gave && got) {
      clearTimeout(timer);
      settle(result);
    }
  };
  // Messages are handled one at a time, in order.
  let queue = Promise.resolve();
  const handle = (m: NearbyMessage) => {
    queue = queue.then(async () => {
      if (m.t === 'offer') {
        await send({ t: 'want', salt: m.offer.salt, want: await engine.relayWant(m.offer) });
      } else if (m.t === 'want' && !gave) {
        const items = await engine.relayGive(m.salt, Array.isArray(m.want) ? m.want : [], o.maxBytes);
        await send({ t: 'give', items });
        result.gave = items.length;
        gave = true;
      } else if (m.t === 'give' && !got) {
        const r = await engine.relayTake(Array.isArray(m.items) ? m.items : []);
        result.opened = r.opened;
        result.kept = r.kept;
        got = true;
      }
      finish();
    }).catch((e: Error) => {
      clearTimeout(timer);
      fail(e);
    });
  };
  const start = async () => {
    await send({ t: 'offer', offer: await engine.relayOffer() });
    return done;
  };
  return { start, handle, done };
}

/** A session id for one link, chosen by the phone that connects. */
export const newSession = (random: (n: number) => Uint8Array) => new DataView(random(4).buffer).getUint32(0);

/**
 * The phone being connected to. Each phone that connects picks its own
 * session; this runs one exchange per session. Replies go out to every
 * connected phone at once, and each keeps only frames for its own session.
 * Replies use the largest frame size that phone has written with.
 */
export function host(
  engine: RelayEngine,
  notify: (frame: Uint8Array) => Promise<void>,
  o: { maxSessions?: number; timeoutMs?: number; maxBytes?: number; onDone?: (r: ExchangeResult) => void } = {},
) {
  const sessions = new Map<number, { put: (f: Uint8Array) => void; size: number }>();
  let out: Promise<void> = Promise.resolve();
  return (frame: Uint8Array) => {
    if (frame.length < HEADER) return;
    const id = new DataView(frame.buffer, frame.byteOffset, frame.byteLength).getUint32(0);
    let s = sessions.get(id);
    if (!s) {
      if (sessions.size >= (o.maxSessions ?? 4)) return;
      let seq = 0;
      const entry = { put: (_: Uint8Array) => {}, size: MIN_FRAME };
      const ex = exchange(
        engine,
        (m) => {
          const frames = toFrames(id, seq++, m, entry.size);
          const sent = out.then(async () => {
            for (const f of frames) await notify(f);
          });
          out = sent.catch(() => {});
          return sent;
        },
        { timeoutMs: o.timeoutMs ?? 60_000, maxBytes: o.maxBytes },
      );
      entry.put = reassembler(id, ex.handle);
      sessions.set(id, entry);
      s = entry;
      ex.start()
        .then((r) => o.onDone?.(r), () => {})
        .finally(() => sessions.delete(id));
    }
    s.size = Math.min(512, Math.max(s.size, frame.length));
    s.put(frame);
  };
}

/** The phone that connects: writes its frames, and reads replies for its own session only. */
export function guest(
  engine: RelayEngine,
  write: (frame: Uint8Array) => Promise<void>,
  o: { session: number; frameSize: number; timeoutMs?: number; maxBytes?: number },
) {
  let seq = 0;
  const size = Math.min(512, Math.max(MIN_FRAME, o.frameSize));
  const ex = exchange(
    engine,
    async (m) => {
      for (const f of toFrames(o.session, seq++, m, size)) await write(f);
    },
    { timeoutMs: o.timeoutMs ?? 60_000, maxBytes: o.maxBytes },
  );
  return { onFrame: reassembler(o.session, ex.handle), run: ex.start };
}
