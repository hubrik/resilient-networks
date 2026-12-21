// End-to-end encryption. Pure TypeScript with audited primitives (noble), and
// the same algorithms as libsodium: X25519, Ed25519 and XChaCha20-Poly1305.
// tests/crypto.test.ts checks the results against libsodium itself.
//
// - Identity: 16 random bytes, which are also the 12 recovery words.
// - Group key: 32 random bytes, replaced ("epoch" + 1) when someone leaves.
// - Every message is signed by its author, then encrypted with the group key,
//   and bound to its group, epoch, author and id so it cannot be moved.
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { ed25519, x25519 } from '@noble/curves/ed25519.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { hmac } from '@noble/hashes/hmac.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, concatBytes, utf8ToBytes } from '@noble/hashes/utils.js';
import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

let random: (n: number) => Uint8Array = () => {
  throw new Error('setRandom() must be called first');
};
/** The phone supplies expo-crypto here; there is deliberately no fallback. */
export const setRandom = (fn: (n: number) => Uint8Array) => {
  random = fn;
};
export const randomBytes = (n: number) => random(n);

// --- encoding ---
export const bytesToUtf8 = (b: Uint8Array) => new TextDecoder().decode(b);
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function toB64(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += B64[n >> 18] + B64[(n >> 12) & 63];
    if (i + 1 < b.length) s += B64[(n >> 6) & 63];
    if (i + 2 < b.length) s += B64[n & 63];
  }
  return s;
}
export function fromB64(s: string): Uint8Array {
  if (s.length % 4 === 1) throw new Error('bad encoding');
  const out = new Uint8Array(Math.floor((s.length * 3) / 4));
  let bits = 0;
  let n = 0;
  let j = 0;
  for (const c of s) {
    const v = B64.indexOf(c);
    if (v < 0) throw new Error('bad encoding');
    n = ((n << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (n >> bits) & 255;
    }
  }
  return out;
}
const derive = (secret: Uint8Array, info: string, len = 32) => hkdf(sha256, secret, undefined, utf8ToBytes(info), len);
export const sha256Hex = (s: string) => bytesToHex(sha256(utf8ToBytes(s)));

function asUuid(b: Uint8Array): string {
  const h = b.slice(0, 16);
  h[6] = (h[6] & 0x0f) | 0x40;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = bytesToHex(h);
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
export const uuid = () => asUuid(random(16));

// --- identity ---
export type Identity = {
  entropy: Uint8Array;
  sign: Uint8Array;
  box: Uint8Array;
  signPub: string;
  boxPub: string;
};
export function identityFrom(entropy: Uint8Array): Identity {
  if (entropy.length !== 16) throw new Error('bad identity');
  const sign = derive(entropy, 'rn/identity/sign/v1');
  const box = derive(entropy, 'rn/identity/box/v1');
  return { entropy, sign, box, signPub: toB64(ed25519.getPublicKey(sign)), boxPub: toB64(x25519.getPublicKey(box)) };
}
export const newIdentity = () => identityFrom(random(16));
export const recoveryWords = (id: Identity) => entropyToMnemonic(id.entropy, wordlist);
export const cleanWords = (words: string) => words.trim().toLowerCase().split(/[^a-z]+/).filter(Boolean).join(' ');
/** null when the words are not a valid recovery phrase. */
export function identityFromWords(words: string): Identity | null {
  const w = cleanWords(words);
  if (w.split(' ').length !== 12 || !validateMnemonic(w, wordlist)) return null;
  return identityFrom(mnemonicToEntropy(w, wordlist));
}

/** A stable id only this identity can predict, so re-sending a record replaces it. */
export const recordId = (id: Identity, group: string, key: string) =>
  asUuid(hmac(sha256, derive(id.entropy, 'rn/record-id/v1'), utf8ToBytes(`${group}|${key}`)));

// --- symmetric ---
function lock(key: Uint8Array, plain: Uint8Array, aad: string): string {
  const nonce = random(24);
  return toB64(concatBytes(nonce, xchacha20poly1305(key, nonce, utf8ToBytes(aad)).encrypt(plain)));
}
function unlock(key: Uint8Array, body: string, aad: string): Uint8Array {
  const b = fromB64(body);
  return xchacha20poly1305(key, b.slice(0, 24), utf8ToBytes(aad)).decrypt(b.slice(24));
}
export const sealWith = (key: Uint8Array, value: unknown, context: string) => lock(key, utf8ToBytes(JSON.stringify(value)), context);
export function openWith<T>(key: Uint8Array, body: string, context: string): T | null {
  try {
    return JSON.parse(bytesToUtf8(unlock(key, body, context))) as T;
  } catch {
    return null;
  }
}

// --- to one person ---
export function sealTo(boxPub: string, value: unknown, context: string): string {
  const eph = random(32);
  const ephPub = x25519.getPublicKey(eph);
  const pub = fromB64(boxPub);
  const key = hkdf(sha256, x25519.getSharedSecret(eph, pub), concatBytes(ephPub, pub), utf8ToBytes('rn/seal/v1'), 32);
  return `${toB64(ephPub)}.${sealWith(key, value, context)}`;
}
export function openSealed<T>(id: Identity, body: string, context: string): T | null {
  try {
    const [e, rest] = body.split('.');
    const ephPub = fromB64(e);
    const key = hkdf(sha256, x25519.getSharedSecret(id.box, ephPub), concatBytes(ephPub, fromB64(id.boxPub)), utf8ToBytes('rn/seal/v1'), 32);
    return openWith<T>(key, rest, context);
  } catch {
    return null;
  }
}

// --- signatures ---
const signText = (id: Identity, text: string) => toB64(ed25519.sign(utf8ToBytes(text), id.sign));
function verifyText(signPub: string, text: string, sig: string): boolean {
  try {
    return ed25519.verify(fromB64(sig), utf8ToBytes(text), fromB64(signPub));
  } catch {
    return false;
  }
}

// --- group messages ---
export type Slot = { group: string; epoch: number; sender: string; id: string };
const slotText = (s: Slot) => `rn/msg/v1|${s.group}|${s.epoch}|${s.sender}|${s.id}`;
export function sealMessage(key: Uint8Array, me: Identity, slot: Slot, value: unknown): string {
  const p = JSON.stringify(value);
  return sealWith(key, { p, s: signText(me, `${slotText(slot)}\n${p}`) }, slotText(slot));
}
export function openMessage<T>(key: Uint8Array, signPub: string, slot: Slot, body: string): T | null {
  const m = openWith<{ p: string; s: string }>(key, body, slotText(slot));
  if (!m || !verifyText(signPub, `${slotText(slot)}\n${m.p}`, m.s)) return null;
  return JSON.parse(m.p) as T;
}

// --- group keys ---
export type Wrap = { group: string; epoch: number; recipient: string; sender: string };
const wrapText = (w: Wrap) => `rn/key/v1|${w.group}|${w.epoch}|${w.recipient}|${w.sender}`;
export function wrapKey(groupKey: Uint8Array, me: Identity, recipientBox: string, w: Wrap): string {
  const k = toB64(groupKey);
  return sealTo(recipientBox, { k, s: signText(me, `${wrapText(w)}\n${k}`) }, wrapText(w));
}
export function unwrapKey(me: Identity, senderSign: string, w: Wrap, wrapped: string): Uint8Array | null {
  const m = openSealed<{ k: string; s: string }>(me, wrapped, wrapText(w));
  if (!m || !verifyText(senderSign, `${wrapText(w)}\n${m.k}`, m.s)) return null;
  const key = fromB64(m.k);
  return key.length === 32 ? key : null;
}

// --- invitations ---
/** The server stores only this hash, never the secret itself. */
export const inviteHash = (secret: string) => sha256Hex(`rn/invite/v1|${toB64(derive(fromB64(secret), 'rn/invite/token/v1'))}`);
export const inviteKey = (secret: string) => derive(fromB64(secret), 'rn/invite/key/v1');
const CODE = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, L, O, 0 or 1
export function newCode(): string {
  let s = '';
  // Ten characters, about 50 bits: too many to guess even across many accounts (the server also limits tries).
  while (s.length < 10) {
    const b = random(1)[0];
    if (b < 248) s += CODE[b % 31]; // 248 = 31 * 8, so every letter is equally likely
  }
  return `${s.slice(0, 5)}-${s.slice(5)}`;
}
export const cleanCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const codeHash = (c: string) => sha256Hex(`rn/code/v1|${cleanCode(c)}`);
/** Shows the inviter that the person who joined is the one holding this invitation. */
export const inviteProof = (secretOrCode: string, user: string, signPub: string, boxPub: string) =>
  toB64(hmac(sha256, utf8ToBytes(secretOrCode), utf8ToBytes(`rn/proof/v1|${user}|${signPub}|${boxPub}`)));

// --- phone to phone ---
/** Names one sealed envelope, whoever carries it. */
export const envelopeDigest = (group: string, sender: string, id: string, epoch: number, body: string) =>
  sha256Hex(`rn/relay/v1|${group}|${sender}|${id}|${epoch}|${body}`);
/** A short tag for a digest that changes with every exchange, so two exchanges cannot be linked. */
export const relayTag = (salt: string, digest: string) => toB64(hmac(sha256, fromB64(salt), utf8ToBytes(digest)).slice(0, 9));

// --- compare the pictures ---
const EMOJI = [
  '🐶', '🐱', '🦊', '🐻', '🐼', '🐸', '🐵', '🐔', '🦉', '🐝', '🐢', '🐟', '🐳', '🦋', '🐌', '🐞',
  '🌲', '🌵', '🌻', '🍄', '🌈', '🔥', '⭐', '🌙', '⛄', '🍎', '🍌', '🍇', '🍓', '🥕', '🌽', '🍞',
  '🧀', '🥚', '🍪', '🎂', '☕', '⚽', '🏀', '🎸', '🥁', '🎨', '🎁', '🎈', '🚗', '🚲', '🚂', '⛵',
  '🚀', '🏠', '⛺', '🔑', '🔨', '💡', '📚', '✏️', '✂️', '🕰️', '📷', '☂️', '👑', '🎩', '👟', '🧦',
];
/** Both phones show the same six pictures when no one is in the middle. */
export function safetyPictures(aSignPub: string, bSignPub: string): string[] {
  const h = sha256(utf8ToBytes(`rn/pictures/v1|${[aSignPub, bSignPub].sort().join('|')}`));
  return [...h.slice(0, 6)].map((b) => EMOJI[b & 63]);
}
