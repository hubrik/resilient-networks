// What an invitation QR code or link contains. The link's secret never
// reaches the server; only a hash of it does.
import { bytesToUtf8, fromB64, toB64 } from './crypto.ts';
import { utf8ToBytes } from '@noble/hashes/utils.js';

export type InvitePayload = {
  /** Secret, base64url. */
  s: string;
  /** Group name and kind, so the invitation makes sense offline. */
  g: string;
  k: string;
  /** Who invited you: name, account and public keys. */
  n: string;
  u: string;
  b: string;
  v: string;
  /** Expires, in seconds. */
  e: number;
  /** Only organizers see members. Left out where members see each other, and where the kind already says it. */
  q?: 1;
};
export const CONNECTION = 'Connection';

export const encodeInvite = (p: InvitePayload) => toB64(utf8ToBytes(JSON.stringify([1, p.s, p.g, p.k, p.n, p.u, p.b, p.v, p.e, ...(p.q ? [1] : [])])));

/** Accepts the bare text, or a link that carries it. null when it is not one of ours. */
export function decodeInvite(text: string): InvitePayload | null {
  const m = /(?:^|[?#&]i=)([A-Za-z0-9_-]{80,})$/.exec(text.trim());
  if (!m) return null;
  try {
    const a = JSON.parse(bytesToUtf8(fromB64(m[1]))) as unknown[];
    if (a[0] !== 1 || (a.length !== 9 && a.length !== 10)) return null;
    const [, s, g, k, n, u, b, v, e, q] = a;
    for (const x of [s, g, k, n, u, b, v]) if (typeof x !== 'string' || x.length > 200) return null;
    if (typeof e !== 'number' || fromB64(s as string).length !== 16) return null;
    if (fromB64(b as string).length !== 32 || fromB64(v as string).length !== 32) return null;
    if (q !== undefined && q !== 1) return null;
    return { s, g, k, n, u, b, v, e, ...(q ? { q } : {}) } as InvitePayload;
  } catch {
    return null;
  }
}

/** With a web address configured the link works for people without the app; the secret stays after the #. */
export const inviteLink = (payload: string, webBase?: string) =>
  webBase ? `${webBase.replace(/\/$/, '')}/join#i=${payload}` : `resilientnetworks://join?i=${payload}`;

const DAY = 86400_000;
/** How long the codes on a poster last. A link or a code read aloud lasts a week. */
export const POSTER_DAYS = 30;
export type Way = 'person' | 'distance' | 'poster';
/** Which of the three ways to invite an invitation was made with. */
export const wayOf = (i: { in_person: number; created_at: number; expires_at: number }): Way =>
  i.in_person ? 'person' : i.expires_at - i.created_at > 7 * DAY ? 'poster' : 'distance';
/** A code made for today is shown again while it has half its day left. After that a new one is made. */
export const stillGood = (i: { expires_at: number }, now: number) => i.expires_at - now > DAY / 2;
/** What to call an invitation in a list. */
export const titleOf = (i: { name: string; code: string | null; in_person: number; created_at: number; expires_at: number }) =>
  i.name || (i.in_person ? 'Code shown in person' : `${wayOf(i) === 'poster' ? 'Poster' : 'Link'}${i.code ? ` ${i.code}` : ''}`);
/** Whole days until it expires, for the words that go with it. */
export const daysLeft = (i: { expires_at: number }, now = Date.now()) => Math.max(1, Math.floor((i.expires_at - now) / DAY));
