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
// The longest message is an offer of everything a phone may hold, about 30 KB.
// It has to fit MAX_PIECES of the smallest frames (40 KB).
const MAX_MESSAGE = 64_000;
const MAX_PIECES = 4096;
/** Envelopes go over in batches of about this size, each kept as soon as it lands. */
const BATCH = 8_000;
/** Longer than any envelope a phone accepts (relayTake), and still fits the smallest frames. */
const MAX_ITEM = 30_000;
/** Messages one session may have half finished. An exchange needs three. */
const MAX_OPEN = 8;

export type NearbyMessage =
  | { t: 'offer'; offer: RelayOffer }
  | { t: 'want'; salt: string; want: string[] }
  | { t: 'give'; items: Carried[]; more?: boolean };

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

/** Puts frames back together. Ignores frames for other sessions, repeats, and anything malformed. Holds a few unfinished messages at most, dropping the oldest. */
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
    if (!p) {
      if (parts.size >= MAX_OPEN) parts.delete(parts.keys().next().value!);
      parts.set(seq, (p = { count, got: new Map(), size: 0 }));
    }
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

/** `complete` is false when the link failed part way; what had already arrived is kept. */
export type ExchangeResult = { opened: number; kept: number; gave: number; complete: boolean };

export type ExchangeOptions = {
  maxBytes?: number;
  /** Give up when nothing has moved either way for this long. */
  quietMs?: number;
  /** Give up after this long even if data still moves, so no phone can hold a link forever. */
  maxMs?: number;
};

/** Splits envelopes into messages of about BATCH bytes. Always at least one, even if empty. */
function batches(items: Carried[]): Carried[][] {
  const out: Carried[][] = [[]];
  let size = 0;
  for (const c of items) {
    const n = enc.encode(JSON.stringify(c)).length + 1;
    if (n > MAX_ITEM) continue;
    if (size && size + n > BATCH) {
      out.push([]);
      size = 0;
    }
    out[out.length - 1].push(c);
    size += n;
  }
  return out;
}

/**
 * One exchange with one phone, run the same way on both. Each side sends its
 * offer, answers the other's offer with what it lacks, and gives what was asked
 * for in small batches. Settles when both have given. If the link fails, settles
 * with what got across, or rejects if nothing did; the next meeting carries on
 * from there. Call `touch` whenever a frame moves, so a slow link is not
 * mistaken for a dead one.
 */
export function exchange(engine: RelayEngine, send: (m: NearbyMessage) => Promise<void>, o: ExchangeOptions = {}) {
  const result: ExchangeResult = { opened: 0, kept: 0, gave: 0, complete: false };
  let [offered, wanted, gave, got, over] = [false, false, false, false, false];
  let settle!: (r: ExchangeResult) => void;
  let fail!: (e: Error) => void;
  const done = new Promise<ExchangeResult>((res, rej) => {
    settle = res;
    fail = rej;
  });
  done.catch(() => {}); // whoever called start hears of it there
  let quiet: ReturnType<typeof setTimeout> | undefined;
  let longest: ReturnType<typeof setTimeout> | undefined;
  const end = (e?: Error) => {
    if (over) return;
    over = true;
    clearTimeout(quiet);
    clearTimeout(longest);
    result.complete = !e;
    if (e && !result.opened && !result.kept && !result.gave) fail(e);
    else settle(result);
  };
  const touch = () => {
    if (over) return;
    clearTimeout(quiet);
    quiet = setTimeout(() => end(new Error('timed out')), o.quietMs ?? 20_000);
  };
  const finish = () => {
    if (gave && got) end();
  };
  // One message goes out at a time.
  let out: Promise<void> = Promise.resolve();
  const post = (m: NearbyMessage) => {
    const sent = out.then(async () => {
      if (over) return;
      await send(m);
      touch();
    });
    out = sent.catch(() => {});
    return sent;
  };
  const give = async (salt: string, want: string[]) => {
    const all = batches(await engine.relayGive(salt, want, o.maxBytes));
    for (const [i, items] of all.entries()) {
      await post({ t: 'give', items, more: i < all.length - 1 });
      if (over) return;
      result.gave += items.length;
    }
    gave = true;
    finish();
  };
  // Messages are handled one at a time, in order. Giving runs alongside, so
  // what arrives meanwhile is kept at once.
  let queue: Promise<void> = Promise.resolve();
  const handle = (m: NearbyMessage) => {
    touch();
    queue = queue.then(async () => {
      if (over) return;
      if (m.t === 'offer' && !offered) {
        offered = true;
        await post({ t: 'want', salt: m.offer.salt, want: await engine.relayWant(m.offer) });
      } else if (m.t === 'want' && !wanted) {
        wanted = true;
        give(m.salt, Array.isArray(m.want) ? m.want : []).catch(end);
      } else if (m.t === 'give' && !got) {
        const r = await engine.relayTake(Array.isArray(m.items) ? m.items : []);
        result.opened += r.opened;
        result.kept += r.kept;
        if (m.more !== true) got = true;
        finish();
      }
    }).catch(end);
  };
  const start = async () => {
    touch();
    longest = setTimeout(() => end(new Error('took too long')), o.maxMs ?? 180_000);
    try {
      await post({ t: 'offer', offer: await engine.relayOffer() });
    } catch (e) {
      end(e as Error);
    }
    return done;
  };
  return { start, handle, touch, done };
}

/** A session id for one link, chosen by the phone that connects. */
export const newSession = (random: (n: number) => Uint8Array) => {
  const b = random(4);
  return new DataView(b.buffer, b.byteOffset, 4).getUint32(0);
};

/**
 * The phone being connected to. Each phone that connects picks its own
 * session; this runs one exchange per session. Replies go out to every
 * connected phone at once, and each keeps only frames for its own session.
 * Replies use the largest frame size that phone has written with.
 */
export function host(
  engine: RelayEngine,
  notify: (frame: Uint8Array) => Promise<void>,
  o: ExchangeOptions & { maxSessions?: number; onDone?: (r: ExchangeResult) => void } = {},
) {
  const sessions = new Map<number, { put: (f: Uint8Array) => void; touch: () => void; size: number }>();
  const ended = new Set<number>(); // late frames must not start a finished session again
  let out: Promise<void> = Promise.resolve();
  return (frame: Uint8Array) => {
    if (frame.length < HEADER) return;
    const id = new DataView(frame.buffer, frame.byteOffset, frame.byteLength).getUint32(0);
    let s = sessions.get(id);
    if (!s) {
      if (ended.has(id)) return;
      if (sessions.size >= (o.maxSessions ?? 4)) return;
      let seq = 0;
      const entry = { put: (_: Uint8Array) => {}, touch: () => {}, size: MIN_FRAME };
      const ex = exchange(
        engine,
        (m) => {
          const frames = toFrames(id, seq++, m, entry.size);
          const sent = out.then(async () => {
            for (const f of frames) {
              await notify(f);
              ex.touch();
            }
          });
          out = sent.catch(() => {});
          return sent;
        },
        o,
      );
      entry.put = reassembler(id, ex.handle);
      entry.touch = ex.touch;
      sessions.set(id, entry);
      s = entry;
      ex.start()
        .then((r) => o.onDone?.(r), () => {})
        .finally(() => {
          sessions.delete(id);
          ended.add(id);
          if (ended.size > 64) ended.delete(ended.keys().next().value!);
        });
    }
    s.size = Math.min(512, Math.max(s.size, frame.length));
    s.touch();
    s.put(frame);
  };
}

/** The phone that connects: writes its frames, and reads replies for its own session only. */
export function guest(
  engine: RelayEngine,
  write: (frame: Uint8Array) => Promise<void>,
  o: ExchangeOptions & { session: number; frameSize: number },
) {
  let seq = 0;
  const size = Math.min(512, Math.max(MIN_FRAME, o.frameSize));
  const ex = exchange(
    engine,
    async (m) => {
      for (const f of toFrames(o.session, seq++, m, size)) {
        await write(f);
        ex.touch();
      }
    },
    o,
  );
  const put = reassembler(o.session, ex.handle);
  const onFrame = (f: Uint8Array) => {
    if (f.length >= HEADER && new DataView(f.buffer, f.byteOffset, f.byteLength).getUint32(0) === o.session >>> 0) ex.touch();
    put(f);
  };
  return { onFrame, run: ex.start };
}
