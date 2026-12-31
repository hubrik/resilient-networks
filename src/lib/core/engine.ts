// Group sync, end-to-end encrypted. No React or Expo imports: the app passes
// in its database and Supabase client, and the tests run several "phones"
// against a real server with this same code.
//
// The phone is the source of truth. Anything that changes the server is first
// written to `ops` or `outbox`, so it survives restarts and waits for a
// connection. sync() is safe to call at any time, as often as you like.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Db } from '../../db/schema.ts';
import {
  codeHash, envelopeDigest, fromB64, inviteHash, inviteKey, inviteProof, newCode, openMessage, openSealed, openWith, randomBytes, recordId,
  relayTag, sealMessage, sealTo, sealWith, toB64, unwrapKey, uuid, wrapKey, type Identity,
} from './crypto.ts';
import { CONNECTION, encodeInvite, type InvitePayload } from './invite.ts';
import { otherKind } from './kind.ts';
import { count, linksTo, type TotalsAnswers } from './links.ts';
import { mayShare } from './places.ts';
import { PLAN_KEY, PLAN_MAX, anyonePlans, type Change } from './plans.ts';
import { PERSONAL } from './ready.ts';
import type { SetupData } from './setup.ts';
import { gotId } from './sheet.ts';
import { tripOf, type Trip } from './trip.ts';

const DAY = 86400_000;
const CHECKIN_FRESH = 2 * DAY; // an old "I need help" must never go out as if it were new
const CHECKIN_KEPT = 30 * DAY;
export const LOCATION_KEPT = 3 * DAY;
const TIMER_MAX = 14 * DAY;
/** Phone to phone: how long and how much this phone carries (docs/phone-to-phone.md). */
const CARRY_FOR = CHECKIN_FRESH;
const CARRY_COUNT = 2000;
const CARRY_BYTES = 2_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** A sealed envelope as it travels between phones: group, sender, id, epoch, body, expires. */
export type Carried = { g: string; s: string; i: string; e: number; b: string; x: number | null };
/** What one phone tells another it holds. The tags change with each exchange. */
export type RelayOffer = { v: 1; salt: string; have: string[] };
/** Who may change each kind of shared item. Everyone's phone checks this, so a changed app cannot get around it. */
const ITEM_RULES: Record<string, 'owner' | 'anyone' | 'organizer'> = {
  skill: 'owner', need: 'owner', offer: 'owner', reply: 'owner', buddy: 'owner', pantry: 'anyone', meeting: 'organizer', match: 'organizer',
  // How someone answers a meeting when it is not a plain yes, who came, and what was decided.
  vote: 'owner', rsvp: 'owner', came: 'organizer', minute: 'organizer',
  notice: 'organizer', suggest: 'owner', drill: 'organizer', drillin: 'owner', lesson: 'owner', ready: 'owner',
  // A pet that someone chose to show the group, with a small photo.
  pet: 'owner',
  // A rescue sheet, and the receipt for one. Only between two people (see PRIVATE_KINDS).
  sheet: 'owner', got: 'owner',
  // Meeting places, shelters, water, hazards. Only organizers, so no one can send a group to the wrong place.
  place: 'organizer',
  // Something to do. A member says they will do it, or that it is done, with a reply.
  task: 'organizer',
  // What an organizer did. Written once by their phone, and never changed or removed.
  log: 'organizer',
  // A larger group this one is linked to, and what a linked group sends there: numbers, never names.
  link: 'organizer', total: 'owner',
  // Which group is the organizers' room: its id is the item's id. Written by the organizer who opens it, and never
  // changed. Without this word a phone does not believe the server about a room.
  room: 'organizer',
  // The small photo a group shows for itself.
  face: 'organizer',
  page: 'organizer', person: 'organizer', draft: 'organizer',
};
/** Only in the organizers' room, where nothing else is accepted: notes, people who may need help, and drafts of news. */
const ROOM_KINDS = ['page', 'person', 'draft'];
/** Only over the private connection between two people. Phones refuse to send these to a group, and ignore any that arrive there. */
const PRIVATE_KINDS = ['sheet', 'got'];
/** Entries that may hold a small photo. */
const PHOTO_KINDS = ['pet', 'sheet', 'face'];
/** How many people a phone writes down for itself in each group (see `known`). Organizers come first: they change the key. */
const KNOWN = 30;
/** For a query. The names are fixed, above. */
const ORGANIZER_KINDS = Object.keys(ITEM_RULES).filter((k) => ITEM_RULES[k] === 'organizer').map((k) => `'${k}'`).join(', ');
const SETUP_KEY = /^[a-z]{1,20}\.[a-z]{1,20}$/;
export type MyLocation = { lat: number | null; lon: number | null; at: number };
export type MyTimer = { id: string; due: number; note: string; done: boolean; at: number; trip?: Trip };
/** About a kilometre: enough to know which part of town. */
const rough = (n: number) => Math.round(n * 100) / 100;
/**
 * Opening Emergency sends an automatic note. It must not hide what the person
 * said themselves: "I need help" stands until they say they are safe, and
 * "I'm safe" stands for an hour, after which opening Emergency is news.
 */
const answerHolds = (status: Status, gap: number) => (status === 'help' ? gap < CHECKIN_FRESH : status === 'safe' ? gap < 60 * 60_000 : false);

export type Status = 'safe' | 'help' | 'auto';
type Payload =
  | { t: 'profile'; name: string; box?: string; at: number }
  | { t: 'vouch'; user: string; sign: string; box: string; at: number }
  | { t: 'known'; d: string; at: number }
  | { t: 'checkin'; status: Status; message: string; at: number }
  | { t: 'rollcall'; id: string; started: number; ended: boolean; at: number }
  | { t: 'assign'; rollcall: string; target: string; helper: string; at: number }
  | { t: 'paper'; id: string; name: string; phone: string; buddy: string; removed: boolean; at: number }
  | { t: 'paperstatus'; id: string; status: 'safe' | 'help' | 'unknown'; at: number }
  | { t: 'item'; id: string; kind: string; data: string; removed: boolean; at: number }
  | { t: 'timer'; id: string; due: number; note: string; done: boolean; at: number; trip?: Trip }
  | { t: 'seen'; user: string; at: number }
  | { t: 'location'; lat: number | null; lon: number | null; exact: boolean; at: number }
  | { t: 'setup'; key: string; data: string; at: number }
  | { t: 'plan'; plan: string; key: string; data: string; at: number }
  | { t: 'answer'; step: string; key: string; value: string; at: number };

type LocalGroup = {
  id: string; name: string; kind: string; remote_id: string | null; state: string; role: string; epoch: number; purpose: string;
  broadcast: number; household: number; share_status: number; share_location: number; cursor: number;
  /** For an organizers' room: the group it belongs to. */
  room_of: string | null;
};
export type InvitePreview = {
  group_id: string; kind: string; broadcast: boolean; label: string | null; needs_approval: boolean; /** Null for a group found in the search. */ members: number | null;
  inviter: string; inviter_box: string | null; inviter_sign: string | null;
};
/** A neighbourhood or town group whose organizers let anyone find it. */
export type Found = { group_id: string; code: string; name: string; type: string; place: string };
export type Listing = Found & { invite_id: string };
/** How long a group stays in the search without hearing from any organizer's phone. */
const LISTED_DAYS = 90;
type Accept = {
  problem?: string; group_id: string; kind: string; broadcast: boolean; status: string; epoch: number; sealed: string | null; sealed_epoch: number | null;
  inviter: string;
};
const PROBLEMS: Record<string, string> = {
  not_found: 'No live invitation matches that. Check the code, or ask for a new one.',
  cancelled: 'This invitation was cancelled. Ask for a new one.',
  expired: 'This invitation has expired. Ask for a new one.',
  used: 'This invitation has already been used. Ask for a new one.',
  slow_down: 'Too many tries. Wait an hour, then try again.',
};
export const problemText = (p: string) => PROBLEMS[p] ?? 'That did not work. Try again.';

/** The server said no, so trying again will not help. */
class Refused extends Error {}
/** No connection, or the server is having trouble. Try again later. */
class Later extends Error {}

export type EngineDeps = {
  db: Db;
  sb: SupabaseClient | null;
  me: Identity;
  online: () => boolean;
  /** Something was changed on this phone, so it may need sending. */
  changed?: () => void;
  /** A sync finished, so screens should refresh. */
  refreshed?: () => void;
  /** Runs before signing in: finishes a deletion, or takes over the old phone's session. */
  beforeSignIn?: () => Promise<void>;
  now?: () => number;
};

export function createEngine({ db, sb, me, online, changed = () => {}, refreshed = () => {}, beforeSignIn, now = Date.now }: EngineDeps) {
  const setting = async <T>(key: string, fallback: T): Promise<T> => {
    const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
    return r ? (JSON.parse(r.value) as T) : fallback;
  };
  const saveSetting = (key: string, value: unknown) =>
    db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));
  const myName = () => setting('myName', '');
  const myUser = () => setting('userId', '');
  const group = (id: string) => db.getFirstAsync<LocalGroup>('SELECT * FROM groups WHERE id = ?', id);
  const keyFor = async (remote: string, epoch: number) => {
    const r = await db.getFirstAsync<{ key: string }>('SELECT key FROM group_keys WHERE remote_id = ? AND epoch = ?', remote, epoch);
    return r ? fromB64(r.key) : null;
  };
  const saveKey = (remote: string, epoch: number, key: Uint8Array) =>
    db.runAsync('INSERT OR REPLACE INTO group_keys (remote_id, epoch, key) VALUES (?, ?, ?)', remote, epoch, toB64(key));
  const addOp = async (kind: string, groupId: string, body: unknown = {}) => {
    await db.runAsync('INSERT INTO ops (kind, group_id, body) VALUES (?, ?, ?)', kind, groupId, JSON.stringify(body));
    changed();
  };

  /** Records what this organizer did, for everyone in the group to see. */
  const note = async (groupId: string, what: string) => {
    const g = await group(groupId);
    if (!g?.remote_id || g.state !== 'active' || g.role !== 'organizer' || g.kind === CONNECTION || g.room_of) return;
    await db.runAsync("INSERT INTO items (id, group_id, kind, data, at) VALUES (?, ?, 'log', ?, ?)", uuid(), groupId, JSON.stringify({ what }), now());
  };
  const memberOf = async (groupId: string, user: string) => {
    const m = await db.getFirstAsync<{ name: string; status: string }>('SELECT name, status FROM members WHERE group_id = ? AND user_id = ?', groupId, user);
    return { name: m?.name || 'a member', waiting: m?.status === 'pending' };
  };

  /**
   * Records that `user` really is in the group with these keys, so this phone may hand them the group key.
   * The server's member list is never enough on its own: a server that adds an account must not get the key.
   */
  const vouch = (groupId: string, user: string, sign: string, box: string, mine: boolean) =>
    db.runAsync(
      `INSERT INTO vouches (group_id, user_id, sign_pub, box_pub, mine) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (group_id, user_id) DO UPDATE SET sign_pub = excluded.sign_pub, box_pub = excluded.box_pub, mine = max(vouches.mine, excluded.mine)`,
      groupId, user, sign, box, mine ? 1 : 0,
    );
  const isKey = (k: unknown): k is string => typeof k === 'string' && k.length > 0 && k.length <= 64;

  type Res<T> = { data: T; error: { message: string; code?: string } | null; status: number };
  function check<T>(r: Res<T>): T {
    if (!r.error) return r.data;
    if (r.status >= 400 && r.status < 500 && r.status !== 401 && r.status !== 408 && r.status !== 429) throw new Refused(r.error.message);
    throw new Later(r.error.message);
  }
  const server = () => {
    if (!sb) throw new Later('no server');
    return sb;
  };
  const call = async <T>(fn: string, args: Record<string, unknown>) => check((await server().rpc(fn, args)) as Res<T>);

  // ---------------------------------------------------------------- account
  let signingIn: Promise<string> | null = null;
  /** Signs in anonymously the first time. One at a time, so two callers never make two accounts. */
  const ensureUser = () => (signingIn ??= signIn().finally(() => {
    signingIn = null;
  }));
  async function signIn(): Promise<string> {
    const s = server();
    await beforeSignIn?.();
    const { data } = await s.auth.getSession();
    let uid = data.session?.user.id;
    if (!uid) {
      const r = await s.auth.signInAnonymously();
      if (r.error || !r.data.user) throw new Later(r.error?.message ?? 'could not sign in');
      uid = r.data.user.id;
    }
    if ((await setting('profileFor', '')) !== `${uid}|${me.signPub}`) {
      check(await s.from('profiles').upsert({ id: uid, box_pub: me.boxPub, sign_pub: me.signPub }));
      await saveSetting('userId', uid);
      await saveSetting('profileFor', `${uid}|${me.signPub}`);
    }
    return uid;
  }

  // ------------------------------------------------- things the person does
  /** `kind` only where it can change: everyone else has it from their invitation. The server keeps the kind the group was started as. */
  const metaOf = (g: { name: string; purpose: string; kind?: string }) => ({ name: g.name, purpose: g.purpose, ...(g.kind && otherKind(g.kind) ? { kind: g.kind } : {}) });
  const metaContext = (remote: string, epoch: number) => `rn/meta/v1|${remote}|${epoch}`;

  /** Lets others join a group that was only on this phone. Works offline. */
  async function goOnline(groupId: string) {
    const g = await group(groupId);
    if (!g || g.remote_id) return;
    const remote = uuid();
    await saveKey(remote, 1, randomBytes(32));
    await db.runAsync("UPDATE groups SET remote_id = ?, state = 'active', role = 'organizer', epoch = 1 WHERE id = ?", remote, groupId);
    await addOp('create', groupId);
  }

  type InviteOptions = { inPerson?: boolean; single?: boolean; code?: boolean; approval?: boolean; days?: number; /** Only on this phone, to tell invitations apart. */ name?: string };
  /** Makes an invitation. Works offline: others can scan it now and it completes when both phones have a connection. */
  async function invite(groupId: string, o: InviteOptions = {}) {
    await goOnline(groupId);
    const g = await group(groupId);
    if (!g?.remote_id) throw new Error('This group is not on this phone.');
    const id = uuid();
    const secret = toB64(randomBytes(16));
    const code = o.code ? newCode() : null;
    const expires = now() + (o.days ?? 7) * DAY;
    await db.runAsync(
      'INSERT INTO invites (id, group_id, secret, code, in_person, max_uses, expires_at, created_at, name, approval) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, groupId, secret, code, o.inPerson ? 1 : 0, o.single ? 1 : null, expires, now(), (o.name ?? '').slice(0, 60), o.approval ? 1 : 0,
    );
    await addOp('invite', groupId, { id, approval: !!o.approval });
    return id;
  }

  /** The text for an invitation's QR code or link. */
  async function invitePayload(inviteId: string): Promise<string | null> {
    const i = await db.getFirstAsync<{ secret: string; group_id: string; expires_at: number }>('SELECT * FROM invites WHERE id = ?', inviteId);
    const g = i && (await group(i.group_id));
    if (!i || !g) return null;
    return encodeInvite({
      s: i.secret, g: g.name.slice(0, 80), k: g.kind, n: (await myName()).slice(0, 60), u: await myUser(), b: me.boxPub, v: me.signPub,
      e: Math.floor(i.expires_at / 1000), ...(g.broadcast && g.kind !== 'City or region' ? { q: 1 as const } : {}),
    });
  }

  async function cancelInvite(inviteId: string) {
    const i = await db.getFirstAsync<{ group_id: string }>('SELECT group_id FROM invites WHERE id = ?', inviteId);
    if (!i) return;
    await db.runAsync('UPDATE invites SET cancelled = 1 WHERE id = ?', inviteId);
    await addOp('cancel', i.group_id, { id: inviteId });
  }

  /** A connection is a private group of two, so it gets the same encryption and controls. */
  async function newConnection(): Promise<string> {
    const id = `c${uuid()}`;
    await db.runAsync(
      "INSERT INTO groups (id, name, kind, created_at, share_status, share_location, share_needs) VALUES (?, '', ?, ?, 1, 0, 0)", id, CONNECTION, now(),
    );
    return invite(id, { inPerson: true, single: true });
  }

  /** Accept a scanned or opened invitation. Works offline. `inPerson` means it was scanned from the other phone. */
  async function acceptPayload(p: InvitePayload, inPerson: boolean, share = true): Promise<string> {
    if (p.e * 1000 < now()) throw new Error(problemText('expired'));
    if (p.v === me.signPub) throw new Error('This is your own invitation. The other person needs to scan it.');
    const again = await db.getFirstAsync<{ group_id: string }>(
      "SELECT o.group_id FROM ops o JOIN groups g ON g.id = o.group_id WHERE o.kind = 'accept' AND json_extract(o.body, '$.secret') = ?", p.s,
    );
    if (again) return again.group_id;
    const id = `g${uuid()}`;
    const wide = p.k === 'City or region' || !!p.q;
    await db.runAsync(
      `INSERT INTO groups (id, name, kind, created_at, share_status, share_location, share_needs, state, role, broadcast)
       VALUES (?, ?, ?, ?, ?, 0, 0, 'joining', 'member', ?)`,
      id, p.g || p.n, p.k, now(), share ? 1 : 0, wide ? 1 : 0,
    );
    if (p.u) await pin(p.u, p.v, p.b, inPerson);
    // Someone who has never been online has no account id yet: use their key until the server tells us.
    if (p.k === CONNECTION) await linkPerson(p.u || `key:${p.v}`, p.n);
    await addOp('accept', id, { hash: inviteHash(p.s), secret: p.s, proof: p.s, box: p.b, sign: p.v, user: p.u, inPerson, expires: p.e * 1000 });
    return id;
  }

  /** Looks up a short code. Needs a connection. */
  async function previewCode(code: string): Promise<InvitePreview> {
    await ensureUser();
    const r = await call<InvitePreview & { problem?: string }>('preview_invite', { p_hash: codeHash(code) });
    if (r.problem) throw new Error(problemText(r.problem));
    return r;
  }
  async function acceptCode(code: string, p: InvitePreview, share = true): Promise<string> {
    const have = await db.getFirstAsync<{ id: string }>("SELECT id FROM groups WHERE remote_id = ? AND state != 'left'", p.group_id);
    if (have) return have.id;
    const id = `g${uuid()}`;
    await db.runAsync(
      `INSERT INTO groups (id, name, kind, created_at, share_status, share_location, share_needs, state, role, broadcast)
       VALUES (?, ?, ?, ?, ?, 0, 0, 'joining', 'member', ?)`,
      id, p.label || p.kind, p.kind, now(), share ? 1 : 0, p.broadcast ? 1 : 0,
    );
    // With a short code the inviter's keys are the server's word. That is the known limit of short codes, and it
    // ends there: from then on this phone takes a group key only from them, or from people they lead to.
    await addOp('accept', id, { hash: codeHash(code), proof: code, box: p.inviter_box, sign: p.inviter_sign, expires: now() + DAY });
    return id;
  }

  /** Looks for groups that others chose to list. Needs a connection. */
  async function findGroups(q: string, types: string[]): Promise<Found[]> {
    await ensureUser();
    try {
      return await call<Found[]>('find_groups', { p_q: q, p_types: types });
    } catch (e) {
      if (/slow_down/.test((e as Error).message)) throw new Error('Too many searches. Wait an hour, then try again.');
      throw e;
    }
  }
  /** How this group is listed now, or null. Only organizers can ask. Needs a connection. */
  async function listing(groupId: string): Promise<Listing | null> {
    const g = await group(groupId);
    if (!g?.remote_id) return null;
    await ensureUser();
    return check((await server().from('listings').select('*').eq('group_id', g.remote_id).maybeSingle()) as Res<Listing | null>);
  }
  /** Lets anyone find the group by its name and area. Each person who asks to join is confirmed first. Also changes what is shown. */
  async function listGroup(groupId: string, type: string, place: string) {
    const have = await listing(groupId);
    const id = have?.invite_id ?? (await invite(groupId, { code: true, approval: true, days: LISTED_DAYS, name: 'Group search' }));
    try {
      // Brings the group and its invitation to the server first, if they are not there yet.
      if (!have && !(await sync())) throw new Later('no connection');
      const code = have?.code ?? (await db.getFirstAsync<{ code: string }>('SELECT code FROM invites WHERE id = ?', id))!.code;
      const g = (await group(groupId))!;
      await call('list_group', { gid: g.remote_id, p_invite: id, p_code: code, p_name: g.name.slice(0, 80), p_type: type, p_place: place });
    } catch (e) {
      if (!have) await cancelInvite(id);
      throw e;
    }
    changed();
  }
  async function unlistGroup(groupId: string) {
    const have = await listing(groupId);
    if (!have) return;
    await call('unlist_group', { gid: have.group_id });
    await db.runAsync('UPDATE invites SET cancelled = 1 WHERE id = ?', have.invite_id);
    changed();
  }
  /** Once a week, so that a group stays in the search while someone still organizes it. */
  async function renewListings() {
    if ((await setting('listingsRenewed', 0)) > now() - 7 * DAY) return;
    if (!(await db.getFirstAsync("SELECT 1 FROM groups WHERE role = 'organizer' AND state = 'active' AND remote_id IS NOT NULL AND kind IN ('Neighbourhood', 'Community', 'City or region')"))) return;
    const r = (await server().rpc('renew_listings')) as Res<{ invite_id: string; expires_at: string }[]>;
    if (r.error) return; // it can wait, and a server from before listings has none
    for (const x of r.data) await db.runAsync('UPDATE invites SET expires_at = ? WHERE id = ?', Date.parse(x.expires_at), x.invite_id);
    await saveSetting('listingsRenewed', now());
  }

  async function forget(groupId: string) {
    const g = await group(groupId);
    for (const t of ['group_members', 'members', 'checkins', 'invites', 'invite_uses', 'published', 'items', 'timers', 'timer_seen', 'locations', 'vouches', 'setup', 'plans']) await db.runAsync(`DELETE FROM ${t} WHERE group_id = ?`, groupId);
    await db.runAsync('DELETE FROM assigns WHERE rollcall IN (SELECT id FROM rollcalls WHERE group_id = ?)', groupId);
    await db.runAsync('DELETE FROM rollcalls WHERE group_id = ?', groupId);
    await db.runAsync('DELETE FROM paper WHERE group_id = ?', groupId);
    await db.runAsync('DELETE FROM settings WHERE key IN (?, ?, ?, ?, ?, ?)', `confirmFirst:${groupId}`, `known:${groupId}`, `knownSent:${groupId}`, `totals:${groupId}`, `gone:${groupId}`, `asks:${groupId}`);
    if (g?.remote_id) await db.runAsync('DELETE FROM group_keys WHERE remote_id = ?', g.remote_id);
    // Only the number of its last key stays. If the server lists this person again, the phone neither goes back to an
    // earlier key nor takes the next one as if it had never been here.
    if (g?.remote_id && g.epoch) await saveSetting(`last:${g.remote_id}`, g.epoch);
    await db.runAsync('DELETE FROM groups WHERE id = ?', groupId);
  }
  const roomOf = (groupId: string) => db.getFirstAsync<LocalGroup>('SELECT * FROM groups WHERE room_of = ?', groupId);
  async function forgetRoom(groupId: string) {
    const room = await roomOf(groupId);
    if (!room) return;
    await db.runAsync('DELETE FROM ops WHERE group_id = ?', room.id);
    await forget(room.id);
  }
  /**
   * Opens the organizers' room: a small group of its own inside a group, with its own key. Needs a connection, so
   * that two organizers cannot each make one. Only this person is in it until they let others in.
   * Someone is waiting, so it takes a turn of its own and brings only this group up to date. The rest follows after.
   */
  async function openRoom(groupId: string): Promise<string> {
    while (running) await running.catch(() => {});
    return new Promise((resolve, reject) => {
      takeTurn(() => makeRoom(groupId).then((id) => (resolve(id), true), (e) => (reject(e), false))).catch(() => {});
    });
  }
  async function makeRoom(groupId: string): Promise<string> {
    await goOnline(groupId);
    if (!(await pass(groupId))) throw new Error('This needs a connection. Try again when you have one.');
    const have = await roomOf(groupId);
    if (have) return have.id;
    const g = await group(groupId);
    if (!g?.remote_id || g.state !== 'active' || g.role !== 'organizer') throw new Error('Only organizers can open the room.');
    const uid = await ensureUser();
    const remote = uuid();
    const key = randomBytes(32);
    const name = `${g.name} organizers`; // seen only by versions of the app from before rooms
    await saveKey(remote, 1, key);
    // Said in the group first, signed: every phone, this one too, takes a group for the room only on an organizer's word.
    await saveItem(groupId, 'room', {}, remote);
    const undo = async () => {
      await db.runAsync('DELETE FROM group_keys WHERE remote_id = ?', remote);
      await db.runAsync('DELETE FROM items WHERE id = ?', remote); // if it was sent already, it names a group that does not exist
    };
    let made = false;
    try {
      made = await call<boolean>('create_room', {
        gid: g.remote_id, rid: remote, p_meta: sealWith(key, { name, purpose: '' }, metaContext(remote, 1)),
        p_wrapped: wrapKey(key, me, me.boxPub, { group: remote, epoch: 1, recipient: uid, sender: uid }),
      });
    } catch (e) {
      // With no answer the room may exist all the same. The next sync finds it, with the key just saved.
      if (e instanceof Refused) await undo();
      throw new Error(e instanceof Refused ? 'The room cannot be opened yet. Try again later.' : 'This needs a connection. Try again when you have one.');
    }
    if (!made) {
      await undo();
      throw new Error('Another organizer has already opened the room. Ask them to let you in.');
    }
    await pass(groupId); // brings the room in, the same way as on every other phone
    await note(groupId, 'Opened a private room for organizers');
    changed();
    const room = await roomOf(groupId);
    if (!room) throw new Error('The room is open. It will be here when you next connect.');
    return room.id;
  }
  /**
   * Lets another organizer into the room. A person decides this by name: the server's word that someone is an
   * organizer is not enough to be given the key.
   */
  async function letIntoRoom(groupId: string, user: string) {
    const room = await roomOf(groupId);
    // The keys this phone was shown for them in the group itself.
    const k = await db.getFirstAsync<{ sign_pub: string; box_pub: string }>(
      `SELECT p.sign_pub, p.box_pub FROM peers p JOIN vouches v ON v.user_id = p.user_id AND v.sign_pub = p.sign_pub AND v.box_pub = p.box_pub
       JOIN members m ON m.group_id = v.group_id AND m.user_id = p.user_id AND m.role = 'organizer' AND m.status = 'active'
       WHERE v.group_id = ? AND p.user_id = ? AND p.new_sign IS NULL`, groupId, user,
    );
    if (!room) throw new Error('This group has no organizers’ room yet.');
    if (!k) throw new Error('Their phone has not finished joining yet, or it has changed. Try again after you have both been online.');
    await vouch(room.id, user, k.sign_pub, k.box_pub, true);
    await addOp('letin', room.id, { user });
  }

  /** Leaves (or deletes a local) group. The phone forgets it at once; the server is told when there is a connection. */
  async function leave(groupId: string) {
    const g = await group(groupId);
    if (!g) return;
    await db.runAsync("DELETE FROM ops WHERE group_id = ? AND kind != 'create'", groupId);
    const unsent = await db.getFirstAsync("SELECT id FROM ops WHERE group_id = ? AND kind = 'create'", groupId);
    if (unsent) await db.runAsync('DELETE FROM ops WHERE group_id = ?', groupId);
    // Sent even for a group that may only be half created: leaving one we are not in does nothing.
    if (g.remote_id && g.state !== 'left') await addOp('leave', groupId, { remote: g.remote_id });
    await forgetRoom(groupId); // the server takes them out of it when they leave
    await forget(groupId);
    changed();
  }
  const removeMember = (groupId: string, user: string, ban: boolean) => addOp('remove', groupId, { user, ban });
  /**
   * Lets someone in who asked to join. The organizer is waiting to see it happen, so like opening the room it takes a
   * turn of its own and brings only this group up to date. `later`: kept, and sent at the next connection.
   */
  async function approve(groupId: string, user: string): Promise<'added' | 'later'> {
    const asked = () => db.getFirstAsync<{ error: string | null }>(
      "SELECT error FROM ops WHERE group_id = ? AND kind = 'approve' AND json_extract(body, '$.user') = ? ORDER BY id DESC LIMIT 1", groupId, user,
    );
    // Not `changed`: that would start a full sync, and this one would have to wait for it.
    if (!(await asked())) await db.runAsync("INSERT INTO ops (kind, group_id, body) VALUES ('approve', ?, ?)", groupId, JSON.stringify({ user }));
    refreshed();
    if (!sb || !online()) return 'later';
    while (running) await running.catch(() => {});
    const done = await new Promise<boolean>((resolve, reject) => {
      takeTurn(() => pass(groupId).then((ok) => (resolve(ok), ok), (e) => (reject(e), false))).catch(() => {});
    });
    const op = await asked();
    if (op?.error) {
      await db.runAsync("DELETE FROM ops WHERE group_id = ? AND kind = 'approve' AND json_extract(body, '$.user') = ?", groupId, user);
      refreshed();
      throw new Error('That did not work. Check that you are still an organizer of this group, then try again.');
    }
    if (op) return 'later';
    // The server says yes too when they are no longer there, so look.
    if (done && !(await db.getFirstAsync("SELECT 1 FROM members WHERE group_id = ? AND user_id = ? AND status = 'active'", groupId, user))) {
      throw new Error('They are no longer asking to join. They can ask again with an invitation.');
    }
    return 'added';
  }
  /** Hands over without leaving. The server refuses it for the only organizer. */
  async function stepDown(groupId: string) {
    await db.runAsync("DELETE FROM ops WHERE group_id = ? AND kind = 'stepdown'", groupId);
    await addOp('stepdown', groupId);
  }
  /** Changes their mind before it has gone through. */
  async function stayOrganizer(groupId: string) {
    await db.runAsync("DELETE FROM ops WHERE group_id = ? AND kind = 'stepdown'", groupId);
    changed();
  }
  const makeOrganizer = (groupId: string, user: string) => addOp('organizer', groupId, { user });

  async function disconnect(user: string) {
    const gs = await db.getAllAsync<{ id: string }>(
      'SELECT g.id FROM groups g JOIN members m ON m.group_id = g.id WHERE g.kind = ? AND m.user_id = ?', CONNECTION, user,
    );
    for (const g of gs) await leave(g.id);
    await db.runAsync('UPDATE people SET remote_user = NULL WHERE remote_user = ?', user);
  }
  async function setBlocked(user: string, on: boolean) {
    await db.runAsync('UPDATE peers SET blocked = ? WHERE user_id = ?', on ? 1 : 0, user);
    if (on) {
      for (const t of ['checkins', 'timers', 'timer_seen', 'locations']) await db.runAsync(`DELETE FROM ${t} WHERE user_id = ?`, user);
      await disconnect(user);
    } else {
      // Their messages were skipped while blocked: read every group again to pick them up.
      await db.runAsync('UPDATE groups SET cursor = 0');
    }
    changed();
  }

  async function setHousehold(groupId: string, on: boolean) {
    await db.runAsync('UPDATE groups SET household = 0');
    // Read the group from the start again, to pick up answers skipped while this was off.
    if (on) await db.runAsync('UPDATE groups SET household = 1, cursor = 0 WHERE id = ?', groupId);
    changed();
  }
  async function setGroupInfo(groupId: string, name: string, purpose: string) {
    await db.runAsync('UPDATE groups SET name = ?, purpose = ? WHERE id = ?', name, purpose, groupId);
    const g = await group(groupId);
    // The name travels with the key, so a change is a new key.
    if (g?.remote_id && g.state === 'active') await addOp('rekey', groupId);
    changed();
  }

  /** Sets the photo a group shows for itself, or takes it away. */
  async function setGroupPhoto(groupId: string, photo: string | null) {
    const g = await group(groupId);
    if (!g || !(g.state === 'local' || (g.state === 'active' && g.role === 'organizer'))) throw new Error('Only organizers can change the photo.');
    // Two organizers may each have set one. Only one is kept.
    const [last, ...rest] = await db.getAllAsync<{ id: string }>("SELECT id FROM items WHERE group_id = ? AND kind = 'face' AND removed = 0 ORDER BY at DESC", groupId);
    if (photo) await saveItem(groupId, 'face', { photo }, last?.id);
    for (const i of photo ? rest : last ? [last, ...rest] : []) await db.runAsync("UPDATE items SET removed = 1, data = '{}', at = max(?, at + 1), by = '' WHERE id = ?", now(), i.id);
    await note(groupId, photo ? 'Changed the group’s photo' : 'Removed the group’s photo');
    changed();
  }

  /** Between a family and an extended family. It travels sealed with the name, so the server can neither read nor change it. */
  async function setKind(groupId: string, kind: string) {
    const g = await group(groupId);
    if (!g || otherKind(g.kind) !== kind || !(g.state === 'local' || (g.state === 'active' && g.role === 'organizer'))) throw new Error('This group cannot be changed.');
    await turnInto(g, kind);
    if (g.remote_id && g.state === 'active') await addOp('rekey', groupId, { kind });
    changed();
  }
  /** What a change of kind means on this phone. */
  async function turnInto(g: LocalGroup, kind: string) {
    // Read the group from the start again: who may change its plans is different now.
    await db.runAsync('UPDATE groups SET kind = ?, cursor = 0 WHERE id = ?', kind, g.id);
    if (kind === 'Family') return;
    // What was meant for one home does not go to relatives in other homes, unless this person shares it again.
    await db.runAsync('UPDATE groups SET household = 0 WHERE id = ?', g.id);
    for (const i of await db.getAllAsync<{ id: string; data: string }>("SELECT id, data FROM items WHERE group_id = ? AND kind = 'place' AND owner = '' AND removed = 0", g.id)) {
      const data = JSON.parse(i.data) as Record<string, unknown>;
      if (mayShare(data.type as string | undefined, kind)) continue;
      await saveItem('', 'place', data);
      await removeItem(i.id);
    }
  }

  async function startRollcall(groupId: string) {
    const id = uuid();
    await db.runAsync('INSERT INTO rollcalls (id, group_id, by, started_at, at) VALUES (?, ?, ?, ?, ?)', id, groupId, '', now(), now());
    await note(groupId, 'Asked everyone to check in');
    changed();
    return id;
  }
  async function endRollcall(id: string) {
    await db.runAsync("UPDATE rollcalls SET ended = 1, at = ?, by = '' WHERE id = ?", now(), id);
    const r = await db.getFirstAsync<{ group_id: string }>('SELECT group_id FROM rollcalls WHERE id = ?', id);
    if (r) await note(r.group_id, 'Stopped asking everyone to check in');
    changed();
  }
  async function assign(rollcall: string, target: string, helper: string) {
    await db.runAsync("INSERT OR REPLACE INTO assigns (rollcall, target, helper, at, by) VALUES (?, ?, ?, ?, '')", rollcall, target, helper, now());
    changed();
  }
  async function savePaper(groupId: string, p: { id?: string; name: string; phone: string; buddy: string; note: string }) {
    const id = p.id ?? uuid();
    await db.runAsync(
      `INSERT INTO paper (id, group_id, name, phone, buddy, note, at, by) VALUES (?, ?, ?, ?, ?, ?, ?, '')
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, phone = excluded.phone, buddy = excluded.buddy, note = excluded.note, at = excluded.at, by = ''`,
      id, groupId, p.name, p.phone, p.buddy, p.note, now(),
    );
    await note(groupId, `${p.id ? 'Changed the details of' : 'Added'} ${p.name}, who has no smartphone`);
    changed();
    return id;
  }
  async function removePaper(id: string) {
    const p = await db.getFirstAsync<{ group_id: string; name: string }>('SELECT group_id, name FROM paper WHERE id = ?', id);
    if (p) await note(p.group_id, `Took ${p.name} off the list of people without a smartphone`);
    await db.runAsync("UPDATE paper SET removed = 1, name = '', phone = '', note = '', at = ?, by = '' WHERE id = ?", now(), id);
    changed();
  }
  async function setPaperStatus(id: string, status: 'safe' | 'help' | 'unknown') {
    await db.runAsync("UPDATE paper SET status = ?, status_at = ?, status_by = '' WHERE id = ?", status, now(), id);
    changed();
  }

  /** Changes one task of a group's guided setup. What is not in `patch` stays as it was. */
  async function setSetup(groupId: string, key: string, patch: SetupData) {
    const old = await db.getFirstAsync<{ data: string; at: number }>('SELECT data, at FROM setup WHERE group_id = ? AND key = ?', groupId, key);
    // Later than what it replaces, even if that came from a phone whose clock is ahead.
    const at = Math.max(now(), (old?.at ?? 0) + 1);
    await db.runAsync(
      `INSERT INTO setup (group_id, key, data, at) VALUES (?, ?, ?, ?)
       ON CONFLICT (group_id, key) DO UPDATE SET data = excluded.data, at = excluded.at, by = ''`,
      groupId, key, JSON.stringify({ ...(old ? (JSON.parse(old.data) as SetupData) : {}), ...patch }), at,
    );
    changed();
  }

  /** Changes one job, role or answer in a plan. What is not in `patch` stays as it was. No group: this phone's own home. */
  function setPlan(groupId: string, plan: string, key: string, patch: Change): Promise<void> {
    // One at a time: tapping "Move up" while still typing saves twice at once, and the second must see the first.
    const next = planSaves.catch(() => {}).then(() => changePlan(groupId, plan, key, patch));
    planSaves = next;
    return next;
  }
  let planSaves: Promise<void> = Promise.resolve();
  async function changePlan(groupId: string, plan: string, key: string, patch: Change) {
    const g = groupId ? await group(groupId) : null;
    if (groupId && (!g || !(g.state === 'local' || g.role === 'organizer' || anyonePlans(g.kind)))) throw new Error('Only organizers can change this plan.');
    const old = await db.getFirstAsync<{ data: string; at: number }>('SELECT data, at FROM plans WHERE group_id = ? AND plan = ? AND key = ?', groupId, plan, key);
    const data = JSON.stringify({ ...(old ? (JSON.parse(old.data) as Change) : {}), ...patch });
    // Other phones would refuse it, and nobody would know.
    if (!PLAN_KEY.test(plan) || !PLAN_KEY.test(key) || data.length > PLAN_MAX) throw new Error('That is too long. Shorten it, or split it in two.');
    await db.runAsync(
      `INSERT INTO plans (group_id, plan, key, data, at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (group_id, plan, key) DO UPDATE SET data = excluded.data, at = excluded.at, by = ''`,
      groupId, plan, key, data, Math.max(now(), (old?.at ?? 0) + 1),
    );
    changed();
  }
  /** Gives a family the changes made at home before there was a family group. What the family already changed stays. */
  async function givePlans(groupId: string) {
    for (const r of await db.getAllAsync<{ plan: string; key: string; data: string }>("SELECT * FROM plans WHERE group_id = ''")) {
      if (!(await db.getFirstAsync('SELECT 1 FROM plans WHERE group_id = ? AND plan = ? AND key = ?', groupId, r.plan, r.key))) await setPlan(groupId, r.plan, r.key, JSON.parse(r.data) as Change);
    }
    await db.runAsync("DELETE FROM plans WHERE group_id = ''");
    changed();
  }

  /** Adds or changes something a group keeps together, or (with no group) something only on this phone. */
  /** A connection, with nobody in it but this person and one other. */
  const isPrivate = async (groupId: string) =>
    (await group(groupId))?.kind === CONNECTION && (await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM members WHERE group_id = ?', groupId))!.n <= 2;
  async function saveItem(groupId: string, kind: string, data: Record<string, unknown>, id: string = uuid()) {
    // What is for the room must never be sent to the whole group by mistake.
    if (ROOM_KINDS.includes(kind) !== !!(groupId && (await group(groupId))?.room_of)) throw new Error('That does not belong here.');
    if (groupId && PRIVATE_KINDS.includes(kind) && !(await isPrivate(groupId))) throw new Error('That can only go to one person at a time.');
    if (groupId && kind === 'place' && !mayShare(data.type as string | undefined, (await group(groupId))?.kind ?? '')) throw new Error('That can only be shared with a family.');
    // Later than what it replaces, even if that came from a phone whose clock is ahead. Otherwise others would refuse it.
    await db.runAsync(
      `INSERT INTO items (id, group_id, kind, data, at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET data = excluded.data, at = max(excluded.at, items.at + 1), by = ''`, id, groupId, kind, JSON.stringify(data), now(),
    );
    changed();
    return id;
  }
  async function removeItem(id: string) {
    const i = await db.getFirstAsync<{ group_id: string; owner: string; kind: string }>('SELECT group_id, owner, kind FROM items WHERE id = ?', id);
    if (i?.kind === 'log' || i?.kind === 'room') return;
    if (i?.owner && ITEM_RULES[i.kind] !== 'anyone') await note(i.group_id, 'Took down something another person posted');
    if (i?.group_id) await db.runAsync("UPDATE items SET removed = 1, data = '{}', at = ?, by = '' WHERE id = ?", now(), id);
    else await db.runAsync('DELETE FROM items WHERE id = ?', id);
    await db.runAsync('DELETE FROM files WHERE id = ?', id);
    changed();
  }
  /** Links this group to a larger one this person is also in. Totals are off until someone turns them on. */
  async function linkTo(groupId: string, largerId: string) {
    const [g, larger] = [await group(groupId), await group(largerId)];
    if (!g || g.role !== 'organizer' || larger?.state !== 'active' || !larger.remote_id || larger.id === g.id || !linksTo(g.kind, larger.kind)) throw new Error('These groups cannot be linked.');
    for (const l of await linksOf(groupId)) if (l.data.to === larger.remote_id) return;
    await saveItem(groupId, 'link', { what: larger.name, to: larger.remote_id, totals: false });
    await note(groupId, `Linked this group to ${larger.name}`);
  }
  const linksOf = async (groupId: string) =>
    (await db.getAllAsync<{ id: string; data: string }>("SELECT id, data FROM items WHERE group_id = ? AND kind = 'link' AND removed = 0", groupId))
      .map((l) => ({ id: l.id, data: JSON.parse(l.data) as { what: string; to: string; totals?: boolean } }));
  async function sendTotals(groupId: string, linkId: string, on: boolean) {
    const l = (await linksOf(groupId)).find((x) => x.id === linkId);
    if (!l) return;
    await saveItem(groupId, 'link', { ...l.data, totals: on }, linkId);
    if (!on) return note(groupId, `Stopped sending totals to ${l.data.what}`);
    if (!(await answerTotals(groupId, linkId, true))) await note(groupId, `Turned on totals to ${l.data.what}`);
  }
  /**
   * Whether this phone may send this group's totals to that larger group. Each organizer who is in both answers for
   * their own phone, once for each larger group, so a colleague who changes the link cannot send them elsewhere from
   * here. The phone that sends also writes the record, with the name it knows the larger group by.
   */
  async function answerTotals(groupId: string, linkId: string, yes: boolean): Promise<boolean> {
    const l = (await linksOf(groupId)).find((x) => x.id === linkId);
    const larger = l && (await db.getFirstAsync<LocalGroup>("SELECT * FROM groups WHERE remote_id = ? AND state = 'active'", String(l.data.to)));
    if (!larger) return false;
    await saveSetting(`totals:${groupId}`, { ...(await setting<TotalsAnswers>(`totals:${groupId}`, {})), [larger.remote_id!]: yes });
    await note(groupId, yes ? `Started sending totals to ${larger.name}: only numbers, no names` : `Chose not to send totals to ${larger.name} from their phone`);
    changed();
    return true;
  }
  async function unlink(groupId: string, linkId: string) {
    const l = (await linksOf(groupId)).find((x) => x.id === linkId);
    if (!l) return;
    await db.runAsync("UPDATE items SET removed = 1, data = '{}', at = ?, by = '' WHERE id = ?", now(), linkId);
    await note(groupId, `Ended the link to ${l.data.what}`);
    changed();
  }
  /**
   * Works out what linked groups send up. The larger group gets numbers and the smaller group's name, in the name of
   * the organizer whose phone this is. It stops as soon as the smaller group, or this person's part in it, does.
   */
  async function countUp(uid: string) {
    const keep = new Set<string>();
    for (const g of await db.getAllAsync<LocalGroup>("SELECT * FROM groups WHERE state = 'active' AND role = 'organizer' AND room_of IS NULL")) {
      const may = await setting<TotalsAnswers>(`totals:${g.id}`, {});
      for (const l of await linksOf(g.id)) {
        if (may[String(l.data.to)] !== true) continue;
        const larger = l.data.totals === true ? await db.getFirstAsync<LocalGroup>("SELECT * FROM groups WHERE remote_id = ? AND state = 'active'", String(l.data.to)) : null;
        if (!larger || larger.id === g.id || !linksTo(g.kind, larger.kind)) continue;
        const people = await db.getAllAsync<{ status: string | null; at: number | null }>(
          `SELECT c.status, c.at FROM members m LEFT JOIN checkins c ON c.group_id = m.group_id AND c.user_id = m.user_id WHERE m.group_id = ?1 AND m.status = 'active'
           UNION ALL SELECT status, status_at FROM paper WHERE group_id = ?1 AND removed = 0`, g.id);
        const asked = await db.getFirstAsync<{ at: number }>('SELECT max(started_at) AS at FROM rollcalls WHERE group_id = ? AND ended = 0', g.id);
        const n = count(people, asked?.at ?? null, now());
        if (!n) continue;
        const id = recordId(me, larger.remote_id!, `total|${l.id}`);
        keep.add(id);
        const data = JSON.stringify({ from: l.id, name: g.name.slice(0, 80), ...n });
        const old = await db.getFirstAsync<{ data: string; at: number; removed: number }>('SELECT data, at, removed FROM items WHERE id = ?', id);
        // Again once a day, so the larger group can tell that the numbers still hold.
        if (old && !old.removed && old.data === data && old.at > now() - DAY) continue;
        await db.runAsync(
          `INSERT INTO items (id, group_id, kind, data, at) VALUES (?, ?, 'total', ?, ?)
           ON CONFLICT (id) DO UPDATE SET data = excluded.data, removed = 0, at = excluded.at, by = ''`, id, larger.id, data, Math.max(now(), (old?.at ?? 0) + 1));
      }
    }
    for (const t of await db.getAllAsync<{ id: string; at: number }>("SELECT id, at FROM items WHERE kind = 'total' AND removed = 0 AND owner IN ('', ?)", uid))
      if (!keep.has(t.id)) await db.runAsync("UPDATE items SET removed = 1, data = '{}', at = ?, by = '' WHERE id = ?", Math.max(now(), t.at + 1), t.id);
  }
  /** "If I have not checked in by then, tell my people." Their phones keep the time, so it works if this one is lost or dead. */
  async function startTimer(due: number, note: string, trip?: Trip | null) {
    const old = await setting<MyTimer | null>('timer', null);
    // Each new timer is a new message, because the server lets a message notify people only once.
    await saveSetting('timer', { id: old && !old.done ? old.id : uuid(), due: Math.min(due, now() + TIMER_MAX), note: note.slice(0, 200), done: false, at: now(), ...(trip ? { trip } : {}) } satisfies MyTimer);
    changed();
  }
  async function endTimer() {
    const t = await setting<MyTimer | null>('timer', null);
    if (!t || t.done) return;
    await saveSetting('timer', { ...t, done: true, at: now() });
    changed();
  }
  /** Where this phone is, for the groups that may see it. Pass null to stop and take it back. */
  async function setLocation(p: { lat: number; lon: number } | null) {
    if (!p && (await setting<MyLocation | null>('location', null))?.lat == null) return;
    await saveSetting('location', { lat: p?.lat ?? null, lon: p?.lon ?? null, at: now() } satisfies MyLocation);
    changed();
  }
  /** 0: off, 1: roughly, 2: exactly. */
  async function shareLocation(groupId: string, level: 0 | 1 | 2) {
    await db.runAsync('UPDATE groups SET share_location = ? WHERE id = ?', level, groupId);
    const l = await setting<MyLocation | null>('location', null);
    if (l && l.lat !== null) await saveSetting('location', { ...l, at: Math.max(now(), l.at + 1) }); // so a change of detail goes out at once
    changed();
  }

  // ----------------------------------------------------------- other people
  /** Reads the groups shared with someone from the start, to pick up what was skipped. */
  const readAgain = (user: string) => db.runAsync('UPDATE groups SET cursor = 0 WHERE id IN (SELECT group_id FROM members WHERE user_id = ?)', user);
  /** Remembers someone's keys the first time. A later change is held until the person accepts it. */
  async function pin(user: string, sign: string, box: string, verified = false) {
    const p = await db.getFirstAsync<{ sign_pub: string; box_pub: string }>('SELECT * FROM peers WHERE user_id = ?', user);
    if (!p) {
      await db.runAsync('INSERT INTO peers (user_id, sign_pub, box_pub, verified) VALUES (?, ?, ?, ?)', user, sign, box, verified ? 1 : 0);
      // A vouch can arrive before the keys do. If it named others, read again: a true one may have come after it.
      const wrong = await db.runAsync('DELETE FROM vouches WHERE user_id = ? AND (sign_pub != ? OR box_pub != ?)', user, sign, box);
      if (wrong.changes) await readAgain(user);
    } else if (p.sign_pub === sign && p.box_pub === box) {
      if (verified) await db.runAsync('UPDATE peers SET verified = 1 WHERE user_id = ?', user);
      // The keys this phone holds are the right ones after all, so what it skipped meanwhile can be read.
      const held = await db.runAsync('UPDATE peers SET new_sign = NULL, new_box = NULL WHERE user_id = ? AND new_sign IS NOT NULL', user);
      if (held.changes) await readAgain(user);
    } else if (verified) {
      // Seen in person, which beats anything the server said.
      await db.runAsync('UPDATE peers SET sign_pub = ?, box_pub = ?, verified = 1, new_sign = NULL, new_box = NULL WHERE user_id = ?', sign, box, user);
      await readAgain(user);
    } else {
      await db.runAsync('UPDATE peers SET new_sign = ?, new_box = ? WHERE user_id = ?', sign, box, user);
    }
  }
  async function acceptNewKeys(user: string) {
    const p = await db.getFirstAsync<{ new_sign: string | null; new_box: string | null }>('SELECT new_sign, new_box FROM peers WHERE user_id = ?', user);
    // The person decided these are the right keys, so this phone vouches for them in every group they share.
    if (p?.new_sign && p.new_box) {
      for (const m of await db.getAllAsync<{ group_id: string }>('SELECT group_id FROM members WHERE user_id = ?', user)) {
        await vouch(m.group_id, user, p.new_sign, p.new_box, true);
      }
    }
    await db.runAsync(
      'UPDATE peers SET sign_pub = new_sign, box_pub = new_box, verified = 0, new_sign = NULL, new_box = NULL WHERE user_id = ? AND new_sign IS NOT NULL', user,
    );
    await db.runAsync('UPDATE groups SET cursor = 0');
    changed();
  }
  async function linkPerson(user: string, name: string) {
    const have = await db.getFirstAsync('SELECT id FROM people WHERE remote_user = ?', user);
    if (!have) {
      await db.runAsync("INSERT INTO people (id, name, role, circle, remote_user) VALUES (?, ?, '', 'family', ?)", `p${uuid()}`, name || 'New connection', user);
    } else if (name) {
      await db.runAsync("UPDATE people SET name = ? WHERE remote_user = ? AND name = 'New connection'", name, user);
    }
  }

  // --------------------------------------------------------- sync: ops first
  async function runOp(kind: string, g: LocalGroup | null, body: Record<string, any>, uid: string) {
    if (kind === 'leave') return call('leave_group', { gid: body.remote });
    if (!g) return;
    const remote = g.remote_id;
    switch (kind) {
      case 'create': {
        const key = await keyFor(remote!, 1);
        if (!key) throw new Refused('missing key');
        return call('create_group', {
          gid: remote, p_kind: g.kind, p_broadcast: !!g.broadcast, p_meta: sealWith(key, metaOf(g), metaContext(remote!, 1)),
          p_wrapped: wrapKey(key, me, me.boxPub, { group: remote!, epoch: 1, recipient: uid, sender: uid }),
        });
      }
      case 'invite': {
        const i = await db.getFirstAsync<{ id: string; secret: string; code: string | null; max_uses: number | null; expires_at: number; cancelled: number }>(
          'SELECT * FROM invites WHERE id = ?', body.id,
        );
        if (!i || i.cancelled) return;
        const key = await keyFor(remote!, g.epoch);
        return call('create_invite', {
          p_id: i.id, gid: remote, p_token_hash: inviteHash(i.secret), p_code_hash: i.code ? codeHash(i.code) : null,
          p_sealed: key ? sealWith(inviteKey(i.secret), { k: toB64(key) }, `rn/invite/v1|${remote}|${g.epoch}`) : null, p_epoch: g.epoch,
          p_label: i.code ? g.name.slice(0, 80) : null, // people typing a code need to see what they are joining
          p_approval: !!body.approval, p_max_uses: i.max_uses, p_expires: new Date(i.expires_at).toISOString(),
        });
      }
      case 'cancel':
        return call('cancel_invite', { p_id: body.id });
      case 'accept': {
        const hello = body.box
          ? sealTo(body.box, { n: await myName(), p: inviteProof(body.proof, uid, me.signPub, me.boxPub) }, `rn/hello/v1|${uid}`)
          : null;
        const r = await call<Accept>('accept_invite', { p_hash: body.hash, p_hello: hello });
        if (r.problem) {
          // The inviter's phone may not have been online yet, or we have been too quick.
          if ((r.problem === 'not_found' || r.problem === 'slow_down') && body.expires > now()) throw new Later(r.problem);
          throw new Refused(problemText(r.problem));
        }
        const dup = await db.getFirstAsync<{ id: string }>('SELECT id FROM groups WHERE remote_id = ? AND id != ?', r.group_id, g.id);
        // The invitation carried the inviter's keys. If it also named their account, the server must agree; if it did
        // not, keys we already hold for that account are not replaced on the server's word. A short code names no
        // account, and its keys came from the server.
        if (body.sign && (!body.user || body.user === r.inviter)) {
          const known = await db.getFirstAsync<{ sign_pub: string }>('SELECT sign_pub FROM peers WHERE user_id = ?', r.inviter);
          const trusted = !!body.user || !known || known.sign_pub === body.sign;
          await pin(r.inviter, body.sign, body.box, !!body.inPerson && trusted);
          if (trusted) await vouch(dup?.id ?? g.id, r.inviter, body.sign, body.box, false);
          await db.runAsync('UPDATE people SET remote_user = ? WHERE remote_user = ?', r.inviter, `key:${body.sign}`);
        }
        if (dup) {
          await db.runAsync("UPDATE groups SET state = ? WHERE id = ? AND state = 'left'", r.status, dup.id);
          return forget(g.id);
        }
        // Someone who left and is invited back does not go back to an earlier key either (see forget).
        const epoch = Math.max(r.epoch, await setting(`last:${r.group_id}`, 0));
        await db.runAsync('UPDATE groups SET remote_id = ?, state = ?, epoch = ?, broadcast = ? WHERE id = ?', r.group_id, r.status, epoch, r.broadcast ? 1 : 0, g.id);
        if (r.sealed && body.secret && r.sealed_epoch === r.epoch) {
          const k = openWith<{ k: string }>(inviteKey(body.secret), r.sealed, `rn/invite/v1|${r.group_id}|${r.epoch}`);
          if (k) {
            const key = fromB64(k.k);
            await saveKey(r.group_id, r.epoch, key);
            await call('share_key', {
              gid: r.group_id, p_epoch: r.epoch,
              p_wraps: [{ user: uid, wrapped: wrapKey(key, me, me.boxPub, { group: r.group_id, epoch: r.epoch, recipient: uid, sender: uid }) }],
            });
          }
        }
        return;
      }
      // Noted only once the server has agreed, so the record never lists something that did not happen.
      case 'remove': {
        const m = await memberOf(g.id, body.user);
        await call('remove_member', { gid: remote, uid: body.user, p_ban: !!body.ban });
        return note(g.id, m.waiting ? 'Turned down a request to join' : `Removed ${m.name}${body.ban ? ' and blocked them from joining again' : ''}`);
      }
      case 'approve': {
        const m = await memberOf(g.id, body.user);
        await call('approve_member', { gid: remote, uid: body.user });
        return note(g.id, `Let ${m.name} in`);
      }
      case 'organizer': {
        const m = await memberOf(g.id, body.user);
        await call('make_organizer', { gid: remote, uid: body.user });
        return note(g.id, `Made ${m.name} an organizer`);
      }
      case 'letin':
        try {
          return await call('add_to_room', { rid: remote, uid: body.user });
        } catch (e) {
          if (e instanceof Refused) await db.runAsync('DELETE FROM vouches WHERE group_id = ? AND user_id = ?', g.id, body.user);
          throw e;
        }
      case 'stepdown': {
        // Phones refuse what a former organizer writes from now on, so everything written until now has to go first.
        await publish(uid);
        const waiting = (table: string, key: string) => db.getFirstAsync(
          `SELECT 1 FROM ${table} i LEFT JOIN published p ON p.group_id = i.group_id AND p.key = ${key} WHERE i.group_id = ? AND i.by = '' AND (p.at IS NULL OR p.at < i.at OR p.epoch < ?)`, g.id, g.epoch,
        );
        if ((await waiting('items', "'item|' || i.id")) || (await waiting('setup', "'setup|' || i.key")) || (await waiting('plans', "'plan|' || i.plan || '|' || i.key"))) throw new Later('not everything is sent yet');
        await call('step_down', { gid: remote });
        return;
      }
      case 'rekey':
        await rotate(g, uid);
        return note(g.id, body.kind ? `Changed this to ${body.kind === 'Family' ? 'a family' : 'an extended family'} group` : 'Changed the group’s name or purpose');
    }
  }

  async function runOps(uid: string) {
    const ops = await db.getAllAsync<{ id: number; kind: string; group_id: string; body: string }>(
      'SELECT * FROM ops WHERE error IS NULL AND next_at <= ? ORDER BY id', now(),
    );
    const held = new Set<string>(); // keep each group's changes in order
    for (const op of ops) {
      if (held.has(op.group_id)) continue;
      try {
        await runOp(op.kind, await group(op.group_id), JSON.parse(op.body), uid);
        await db.runAsync('DELETE FROM ops WHERE id = ?', op.id);
      } catch (e) {
        if (e instanceof Refused) {
          await db.runAsync('UPDATE ops SET error = ? WHERE id = ?', e.message, op.id);
          if (op.kind === 'accept') await db.runAsync("UPDATE groups SET state = 'left' WHERE id = ? AND state = 'joining'", op.group_id);
        } else {
          held.add(op.group_id);
          if ((e as Error).message === 'not_found') await db.runAsync('UPDATE ops SET next_at = ? WHERE id = ?', now() + 10 * 60_000, op.id);
          if ((e as Error).message === 'slow_down') await db.runAsync('UPDATE ops SET next_at = ? WHERE id = ?', now() + 60 * 60_000, op.id);
        }
      }
    }
  }

  // ---------------------------------------------------- sync: groups and keys
  type RemoteGroup = { id: string; name: string | null; kind: string; epoch: number; sealed_meta: string | null; needs_rekey: boolean; broadcast: boolean };
  /** Something only a newer server has. An older one refuses the question; any other trouble is worth trying again. */
  const optional = <T>(r: unknown): T[] => ((r as Res<T[]>).status === 400 ? [] : check(r as Res<T[]>));
  type RemoteMember = { group_id: string; user_id: string; role: string; status: string; hello: string | null; invited_by: string | null };

  type Meta = { name: string; purpose: string; kind?: unknown };
  const readMeta = async (remote: string, epoch: number, sealed: string | null) => {
    const key = sealed && (await keyFor(remote, epoch));
    return key ? openWith<Meta>(key, sealed, metaContext(remote, epoch)) : null;
  };
  const kindToSend = (groupId: string) =>
    db.getFirstAsync("SELECT id FROM ops WHERE group_id = ? AND kind = 'rekey' AND error IS NULL AND json_extract(body, '$.kind') IS NOT NULL", groupId);
  /** Follows a change of kind made on another phone, unless this one has a change of its own still to send. */
  async function readKind(g: LocalGroup, meta: Meta | null): Promise<LocalGroup> {
    if (typeof meta?.kind !== 'string' || otherKind(g.kind) !== meta.kind) return g;
    if (await kindToSend(g.id)) return g;
    await turnInto(g, meta.kind);
    return (await group(g.id))!;
  }

  async function rotate(g: LocalGroup, uid: string) {
    const remote = g.remote_id!;
    const s = server();
    const r = check(await s.from('groups').select('epoch, sealed_meta').eq('id', remote).single()) as { epoch: number; sealed_meta: string | null };
    const ms = check(await s.from('group_members').select('user_id').eq('group_id', remote).eq('status', 'active')) as { user_id: string }[];
    if (r.epoch < g.epoch) return; // see pullGroups: never back to an earlier key
    // Another organizer may have changed the kind since this phone last looked. A new key must not change it back.
    if (r.sealed_meta && !(await keyFor(remote, r.epoch))) await pullKeys(g, uid);
    const now = await readMeta(remote, r.epoch, r.sealed_meta);
    g = await readKind(g, now);
    // Unread, it may differ from what this phone has. Without it, others keep the kind they know.
    const told = now || !r.sealed_meta || (await kindToSend(g.id)) ? g : { ...g, kind: undefined };
    const epoch = r.epoch + 1;
    const key = randomBytes(32);
    const wraps = await wrapsFor(remote, epoch, key, uid, ms.map((m) => m.user_id));
    const ok = await call<boolean>('rotate_key', { gid: remote, new_epoch: epoch, p_meta: sealWith(key, metaOf(told), metaContext(remote, epoch)), p_wraps: wraps });
    if (!ok) return;
    await saveKey(remote, epoch, key);
    await db.runAsync('UPDATE groups SET epoch = ? WHERE id = ?', epoch, g.id);
  }
  async function wrapsFor(remote: string, epoch: number, key: Uint8Array, uid: string, users: string[]) {
    const out: { user: string; wrapped: string }[] = [];
    for (const user of users) {
      // Only someone shown to be in the group, with the keys they were vouched for. Someone whose keys changed
      // gets nothing until this person has accepted the change.
      const box = user === uid ? me.boxPub
        : (await db.getFirstAsync<{ box_pub: string }>(
          `SELECT p.box_pub FROM peers p
           JOIN vouches v ON v.user_id = p.user_id AND v.sign_pub = p.sign_pub AND v.box_pub = p.box_pub
           JOIN groups g ON g.id = v.group_id
           WHERE p.user_id = ? AND p.new_sign IS NULL AND g.remote_id = ?`, user, remote,
        ))?.box_pub;
      if (box) out.push({ user, wrapped: wrapKey(key, me, box, { group: remote, epoch, recipient: user, sender: uid }) });
    }
    return out;
  }
  const signerOf = async (user: string, uid: string) =>
    user === uid ? me.signPub : (await db.getFirstAsync<{ sign_pub: string }>('SELECT sign_pub FROM peers WHERE user_id = ?', user))?.sign_pub;

  /** With `only`, everything is checked but only that group and its room are brought up to date. */
  async function pullGroups(uid: string, only?: string) {
    const s = server();
    const groups = check(await s.from('groups').select('id, name, kind, epoch, sealed_meta, needs_rekey, broadcast')) as RemoteGroup[];
    const members = check(await s.from('group_members').select('group_id, user_id, role, status, hello, invited_by').limit(5000)) as RemoteMember[];
    const formerly = new Map(optional<{ group_id: string; user_id: string; organizer_until: number }>(
      await s.from('group_members').select('group_id, user_id, organizer_until').not('organizer_until', 'is', null),
    ).map((m) => [`${m.group_id}|${m.user_id}`, m.organizer_until]));
    const rooms = new Map(optional<{ id: string; room_of: string }>(await s.from('groups').select('id, room_of').not('room_of', 'is', null)).map((r) => [r.id, r.room_of]));
    groups.sort((x, y) => Number(rooms.has(x.id)) - Number(rooms.has(y.id))); // a room after the group it belongs to
    const users = [...new Set(members.map((m) => m.user_id))].filter((u) => u !== uid);
    for (let i = 0; i < users.length; i += 100) {
      const ps = check(await s.from('profiles').select('id, sign_pub, box_pub').in('id', users.slice(i, i + 100))) as { id: string; sign_pub: string | null; box_pub: string | null }[];
      for (const p of ps) if (p.sign_pub && p.box_pub) await pin(p.id, p.sign_pub, p.box_pub);
    }

    // Groups we were removed from.
    const mine = new Map(members.filter((m) => m.user_id === uid).map((m) => [m.group_id, m]));
    for (const g of await db.getAllAsync<LocalGroup>("SELECT * FROM groups WHERE remote_id IS NOT NULL AND state IN ('active', 'pending')")) {
      if (mine.has(g.remote_id!)) continue;
      if (await db.getFirstAsync("SELECT id FROM ops WHERE group_id = ? AND kind IN ('create', 'accept') AND error IS NULL", g.id)) continue;
      if (g.room_of) { // no longer an organizer: nothing from the room stays on this phone
        await db.runAsync('DELETE FROM ops WHERE group_id = ?', g.id);
        await forget(g.id);
        continue;
      }
      await db.runAsync("UPDATE groups SET state = 'left', household = 0 WHERE id = ?", g.id);
      await db.runAsync('DELETE FROM group_keys WHERE remote_id = ?', g.remote_id);
      for (const t of ['checkins', 'timers', 'timer_seen', 'locations', 'items', 'vouches', 'setup', 'plans']) await db.runAsync(`DELETE FROM ${t} WHERE group_id = ?`, g.id);
      if (g.kind === CONNECTION) await forget(g.id);
      else await forgetRoom(g.id);
    }

    for (const r of groups) {
      const my = mine.get(r.id);
      if (!my || (only && r.id !== only && rooms.get(r.id) !== only)) continue;
      if (await db.getFirstAsync("SELECT id FROM ops WHERE kind = 'leave' AND json_extract(body, '$.remote') = ?", r.id)) continue;
      let g = await db.getFirstAsync<LocalGroup>('SELECT * FROM groups WHERE remote_id = ?', r.id);
      // Which group is a room, and whose, is for an organizer to say (see ITEM_RULES), not the server. One that only the
      // server calls a room is left alone, and a group this phone already has never turns into one.
      const home = await db.getFirstAsync<LocalGroup>("SELECT g.* FROM items i JOIN groups g ON g.id = i.group_id WHERE i.id = ? AND i.kind = 'room' AND i.removed = 0", r.id);
      const parent = home?.state === 'active' && home.role === 'organizer' ? home : null;
      // A new one needs both to agree, and a group has only one. Otherwise an organizer could name another shared group,
      // and a new phone would take that for the room.
      const isRoom = !g && (rooms.has(r.id) || r.kind === 'Organizers');
      if (isRoom && (!parent || rooms.get(r.id) !== parent.remote_id || (await roomOf(parent.id)))) continue;
      if (!g) {
        // After recovering an account on a new phone, or being let into a room.
        await db.runAsync(
          `INSERT INTO groups (id, name, kind, created_at, share_status, share_location, share_needs, remote_id, state, role, broadcast, room_of, epoch)
           VALUES (?, ?, ?, ?, 0, 0, 0, ?, 'active', ?, ?, ?, ?)`,
          `g${uuid()}`, r.name ?? r.kind, r.kind, now(), r.id, my.role, r.broadcast ? 1 : 0, isRoom ? parent!.id : null, await setting(`last:${r.id}`, 0),
        );
        g = (await db.getFirstAsync<LocalGroup>('SELECT * FROM groups WHERE remote_id = ?', r.id))!;
      }
      // Once a room, always that group's room, whatever the server says later.
      if (g.room_of && g.room_of !== parent?.id) continue;
      const handedOver = g.role === 'organizer' && my.role === 'member';
      // Never back to an earlier key: someone removed since then still has it. If the server says so, nothing is sent.
      const was = g.epoch;
      const epoch = Math.max(was, r.epoch);
      await db.runAsync("UPDATE groups SET state = 'active', role = ?, epoch = ?, broadcast = ? WHERE id = ?", my.role, epoch, r.broadcast ? 1 : 0, g.id);
      g = { ...g, epoch, role: my.role, state: 'active' };

      const theirs = members.filter((m) => m.group_id === r.id);
      const seen = new Set(theirs.map((m) => m.user_id));
      const gone = await setting<Record<string, number>>(`gone:${g.id}`, {});
      let someoneLeft = false;
      for (const old of await db.getAllAsync<{ user_id: string }>('SELECT user_id FROM members WHERE group_id = ?', g.id)) {
        if (seen.has(old.user_id)) continue;
        await db.runAsync('DELETE FROM members WHERE group_id = ? AND user_id = ?', g.id, old.user_id);
        for (const t of ['checkins', 'timers', 'timer_seen', 'locations', 'vouches']) await db.runAsync(`DELETE FROM ${t} WHERE group_id = ? AND user_id = ?`, g.id, old.user_id);
        // Totals are only as good as the person who sends them. Nobody keeps these up to date, or can take them back.
        await db.runAsync("DELETE FROM items WHERE group_id = ? AND kind = 'total' AND owner = ?", g.id, old.user_id);
        // Someone who ends a connection takes their rescue sheet with them.
        await db.runAsync("DELETE FROM items WHERE group_id = ? AND kind IN ('sheet', 'got') AND (owner = ? OR kind = 'got')", g.id, old.user_id);
        // The last key they can have held. In a group that hides its members, someone who stepped down goes from view
        // without a change of key, so a member's phone has only the
        // server's word to tell the two apart. An organizer's phone sees everyone.
        const last = r.needs_rekey ? r.epoch : r.epoch - 1;
        gone[old.user_id] = Math.max(gone[old.user_id] ?? 0, r.broadcast && my.role !== 'organizer' ? last : Math.max(was, last));
        someoneLeft = true;
      }
      if (someoneLeft) {
        await saveSetting(`gone:${g.id}`, gone);
        await saveSetting(`known:${g.id}`, (await setting<[string, string][]>(`known:${g.id}`, [])).filter(([user]) => seen.has(user)));
      }
      if (handedOver) await putAway(g, uid, theirs);
      const left: string[] = [];
      for (const m of theirs) {
        if (m.role === 'member' && m.user_id !== uid) {
          const was = await db.getFirstAsync<{ name: string }>("SELECT name FROM members WHERE group_id = ? AND user_id = ? AND role = 'organizer'", g.id, m.user_id);
          if (was) left.push(was.name || 'Someone');
        }
        await db.runAsync(
          `INSERT INTO members (group_id, user_id, role, status, organizer_until) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (group_id, user_id) DO UPDATE SET role = excluded.role, status = excluded.status, organizer_until = excluded.organizer_until`,
          g.id, m.user_id, m.role, m.status, formerly.get(`${r.id}|${m.user_id}`) ?? 0,
        );
        if (m.hello && m.invited_by === uid) await readHello(g, m);
      }
      if (left.length && (await isFirst(g, uid))) for (const name of left) await note(g.id, `${name} stepped down as an organizer`);
      if (g.kind === CONNECTION) {
        if (theirs.length > 1) for (const m of theirs) {
          if (m.user_id === uid) continue;
          const n = await db.getFirstAsync<{ name: string }>('SELECT name FROM members WHERE group_id = ? AND user_id = ?', g.id, m.user_id);
          await linkPerson(m.user_id, n?.name ?? '');
        } else if (await db.getFirstAsync("SELECT key FROM published WHERE group_id = ? AND key = 'joined'", g.id)) {
          await leave(g.id); // the other person ended the connection
          continue;
        }
        if (theirs.length > 1) await db.runAsync("INSERT OR IGNORE INTO published (group_id, key, epoch, at) VALUES (?, 'joined', 0, 0)", g.id);
      }

      // Reading with one key can show who may be trusted with the next, for example on a new phone.
      while ((await pullKeys(g, uid)) && (await db.getFirstAsync('SELECT 1 FROM group_keys WHERE remote_id = ?', r.id))) {
        const before = await trusted(g, uid);
        await pullMessages(g, uid);
        if ((await trusted(g, uid)).size === before.size) break;
      }
      if (g.role === 'organizer' && (r.epoch === 0 || r.needs_rekey)) {
        await rotate(g, uid);
        g = (await group(g.id))!;
      } else {
        const meta = await readMeta(r.id, r.epoch, r.sealed_meta);
        const renaming = await db.getFirstAsync("SELECT id FROM ops WHERE group_id = ? AND kind = 'rekey' AND error IS NULL", g.id);
        if (meta && !renaming && g.kind !== CONNECTION) await db.runAsync('UPDATE groups SET name = ?, purpose = ? WHERE id = ?', meta.name, meta.purpose, g.id);
        g = await readKind(g, meta);
      }
      const key = await keyFor(r.id, g.epoch);
      if (!key) continue; // someone in the group will pass it on when their phone connects
      const have = check(await s.from('group_keys').select('recipient').eq('group_id', r.id).eq('epoch', g.epoch)) as { recipient: string }[];
      const missing = theirs.filter((m) => m.status === 'active' && !have.some((h) => h.recipient === m.user_id)).map((m) => m.user_id);
      const wraps = missing.length ? await wrapsFor(r.id, g.epoch, key, uid, missing) : [];
      if (wraps.length) await call('share_key', { gid: r.id, p_epoch: g.epoch, p_wraps: wraps });
      await pullMessages(g, uid);
    }
  }

  /** Which of this phone's invitations someone joined with. Vouches for them, once. */
  async function readHello(g: LocalGroup, m: RemoteMember) {
    const vouched = !!(await db.getFirstAsync('SELECT user_id FROM vouches WHERE group_id = ? AND user_id = ? AND mine = 1', g.id, m.user_id));
    // Someone who joined before this phone kept track is looked up once, and only to say which invitation it was.
    if (vouched && (await db.getFirstAsync('SELECT user_id FROM invite_uses WHERE group_id = ? AND user_id = ?', g.id, m.user_id))) return;
    const used = (invite: string) => db.runAsync('INSERT OR IGNORE INTO invite_uses (group_id, user_id, invite_id) VALUES (?, ?, ?)', g.id, m.user_id, invite);
    const h = openSealed<{ n: string; p: string }>(me, m.hello!, `rn/hello/v1|${m.user_id}`);
    const peer = await db.getFirstAsync<{ sign_pub: string; box_pub: string }>('SELECT * FROM peers WHERE user_id = ?', m.user_id);
    if (!h || !peer) return;
    for (const i of await db.getAllAsync<{ id: string; secret: string; code: string | null; in_person: number }>('SELECT * FROM invites WHERE group_id = ?', g.id)) {
      const bySecret = inviteProof(i.secret, m.user_id, peer.sign_pub, peer.box_pub) === h.p;
      const byCode = !!i.code && inviteProof(i.code, m.user_id, peer.sign_pub, peer.box_pub) === h.p;
      if (!bySecret && !byCode) continue;
      await used(i.id);
      if (vouched) return;
      await db.runAsync("UPDATE members SET name = ? WHERE group_id = ? AND user_id = ? AND name = ''", String(h.n).slice(0, 60), g.id, m.user_id);
      // They hold this phone's invitation, with exactly these keys: this phone tells the group so.
      await vouch(g.id, m.user_id, peer.sign_pub, peer.box_pub, true);
      if (bySecret && i.in_person) await db.runAsync('UPDATE peers SET verified = 1 WHERE user_id = ?', m.user_id);
      return;
    }
    if (vouched) await used('');
  }

  /** Whose word this phone takes for a group key: this person's own, and people shown to be in the group. With the keys they sign with. */
  async function trusted(g: LocalGroup, uid: string): Promise<Map<string, string>> {
    const rows = await db.getAllAsync<{ user_id: string; sign_pub: string }>(
      `SELECT p.user_id, p.sign_pub FROM vouches v JOIN peers p ON p.user_id = v.user_id AND p.sign_pub = v.sign_pub AND p.box_pub = v.box_pub
       WHERE v.group_id = ? AND p.new_sign IS NULL`, g.id,
    );
    const all = new Map([[uid, me.signPub], ...rows.map((r) => [r.user_id, r.sign_pub] as [string, string])]);
    for (const [user, sign] of await setting<[string, string][]>(`known:${g.id}`, [])) {
      if (!all.has(user) && (await db.getFirstAsync('SELECT 1 FROM peers WHERE user_id = ? AND sign_pub = ? AND new_sign IS NULL', user, sign))) all.set(user, sign);
    }
    // The first key of a room comes from an organizer this phone trusts in its group. After that, only people let into
    // the room count: the server says who is an organizer, and one false key would bring everything in the room with it.
    const first = g.room_of && !(await setting(`last:${g.remote_id}`, 0)) && !(await db.getFirstAsync('SELECT 1 FROM group_keys WHERE remote_id = ?', g.remote_id));
    const home = first ? await group(g.room_of!) : null;
    if (home) {
      const organizers = new Set((await db.getAllAsync<{ user_id: string }>("SELECT user_id FROM members WHERE group_id = ? AND role = 'organizer' AND status = 'active'", home.id)).map((m) => m.user_id));
      for (const [user, sign] of await trusted(home, uid)) if (organizers.has(user) && !all.has(user)) all.set(user, sign);
    }
    return all;
  }
  /**
   * A note to self in each group: whom this phone trusts there, sealed so that only this person can read it. If the
   * phone is lost, and the group's key changes before there is a new one, it is how the new phone knows whose key to
   * take. It is never a reason to give anyone a key.
   */
  async function known(g: LocalGroup, uid: string): Promise<Payload | null> {
    if (g.room_of) return null; // its group has one
    const all = await trusted(g, uid);
    all.delete(uid);
    if (!all.size) return null;
    const first = new Set((await db.getAllAsync<{ user_id: string }>("SELECT user_id FROM members WHERE group_id = ? AND role = 'organizer'", g.id)).map((m) => m.user_id));
    const list = [...all].sort(([x], [y]) => Number(first.has(y)) - Number(first.has(x)) || (x < y ? -1 : 1)).slice(0, KNOWN);
    const text = JSON.stringify(list);
    let was = await setting<{ text: string; at: number } | null>(`knownSent:${g.id}`, null);
    if (was?.text !== text) await saveSetting(`knownSent:${g.id}`, (was = { text, at: Math.max(now(), (was?.at ?? 0) + 1) }));
    return { t: 'known', d: sealTo(me.boxPub, list, `rn/known/v1|${g.remote_id}`), at: was!.at };
  }
  /**
   * Takes in the group's keys. The server's list is not enough here either: whoever makes a key can read everything
   * written with it, so a server could add an account of its own and hand out a key. A key counts when it comes from
   * someone trusted, or when someone trusted has written with it. The second is how a new phone, which knows nobody yet,
   * finds its keys: its own earlier messages open with them.
   * Returns whether some keys are still waiting for that.
   */
  async function pullKeys(g: LocalGroup, uid: string): Promise<boolean> {
    const remote = g.remote_id!;
    const rows = check(await server().from('group_keys').select('epoch, sender, wrapped').eq('group_id', remote).eq('recipient', uid)) as { epoch: number; sender: string; wrapped: string }[];
    let known = await trusted(g, uid);
    rows.sort((x, y) => x.epoch - y.epoch); // the first key of a room is the oldest, and only that one counts as the first
    // Discarded so that another member sends a new one.
    const discard = (epoch: number) => server().from('group_keys').delete().eq('group_id', remote).eq('epoch', epoch).eq('recipient', uid);
    const accept = async (epoch: number, key: Uint8Array) => {
      await saveKey(remote, epoch, key);
      // Messages that arrived before the key are still waiting on the server.
      await db.runAsync('UPDATE groups SET cursor = 0 WHERE id = ?', g.id);
    };
    const waiting = new Map<number, Uint8Array>();
    for (const k of rows) {
      if (await keyFor(remote, k.epoch)) continue;
      const sign = await signerOf(k.sender, uid);
      const key = sign ? unwrapKey(me, sign, { group: remote, epoch: k.epoch, recipient: uid, sender: k.sender }, k.wrapped) : null;
      if (key && known.has(k.sender)) {
        await accept(k.epoch, key);
        known = await trusted(g, uid);
      }
      else if (key) waiting.set(k.epoch, key);
      else if (k.epoch === g.epoch) await discard(k.epoch); // unusable, for example wrapped for a previous phone
    }
    const asks = async () => {
      // In a room, the person can settle it by name, by letting in whoever made the key (see letIntoRoom).
      if (g.room_of) await saveSetting(`asks:${g.id}`, waiting.has(g.epoch) ? rows.find((k) => k.epoch === g.epoch)!.sender : null);
      return waiting.size > 0;
    };
    if (!waiting.size) return asks();
    const written = check(
      await server().from('envelopes').select('id, sender, epoch, body').eq('group_id', remote).in('epoch', [...waiting.keys()].slice(-50)).in('sender', [...known.keys()].slice(0, 100))
        .order('seq', { ascending: false }).limit(500),
    ) as { id: string; sender: string; epoch: number; body: string }[];
    const used = new Set<number>();
    for (const e of written) {
      const key = waiting.get(e.epoch);
      if (!key) continue;
      used.add(e.epoch);
      if (!openMessage(key, known.get(e.sender)!, { group: remote, epoch: e.epoch, sender: e.sender, id: e.id }, e.body)) continue;
      await accept(e.epoch, key);
      waiting.delete(e.epoch);
    }
    // People this phone trusts write with another key, so this one is false.
    if (waiting.has(g.epoch) && used.has(g.epoch)) await discard(g.epoch);
    return asks();
  }

  // --------------------------------------------------------- sync: messages
  async function pullMessages(g: LocalGroup, uid: string) {
    const start = (await db.getFirstAsync<{ cursor: number }>('SELECT cursor FROM groups WHERE id = ?', g.id))!.cursor;
    // Look back a little: a slow write can appear with an earlier number.
    let from = Math.max(0, start - 50);
    for (;;) {
      const rows = check(
        await server().from('envelopes').select('id, sender, epoch, body, seq, created_at, expires_at').eq('group_id', g.remote_id!).gt('seq', from).order('seq').limit(500),
      ) as { id: string; sender: string; epoch: number; body: string; seq: number; created_at: string; expires_at: string | null }[];
      for (const e of rows) {
        from = e.seq;
        // Recent news (check-ins, timers, locations: things that expire within a month) is worth passing on to phones with no connection.
        const sent = Date.parse(e.created_at);
        if (e.expires_at && sent > now() - CARRY_FOR && Date.parse(e.expires_at) - sent <= CHECKIN_KEPT + DAY) {
          await keep({ g: g.remote_id!, s: e.sender, i: e.id, e: e.epoch, b: e.body, x: Date.parse(e.expires_at) }, { uploaded: true });
        }
        const peer = await db.getFirstAsync<{ blocked: number; new_sign: string | null }>('SELECT * FROM peers WHERE user_id = ?', e.sender);
        if (peer?.blocked || peer?.new_sign) continue;
        const [key, sign] = [await keyFor(g.remote_id!, e.epoch), await signerOf(e.sender, uid)];
        if (!key || !sign) continue;
        const p = openMessage<Payload>(key, sign, { group: g.remote_id!, epoch: e.epoch, sender: e.sender, id: e.id }, e.body);
        // One malformed message must not stop the rest from arriving.
        if (p) await apply(g, e.sender, uid, p, e.seq, e.epoch).catch(() => {});
      }
      if (from > start) await db.runAsync('UPDATE groups SET cursor = ? WHERE id = ?', from, g.id);
      if (rows.length < 500) return;
    }
  }

  /** `seq` is its place in the group's messages, when it came from the server. */
  async function apply(g: LocalGroup, sender: string, uid: string, p: Payload, seq: number, epoch: number) {
    // A wrong clock must not make one person's edits win forever.
    const at = Math.min(Number(p.at) || 0, now() + 5 * 60_000);
    const by = sender === uid ? '' : sender;
    const organizer = !!(await db.getFirstAsync("SELECT user_id FROM members WHERE group_id = ? AND user_id = ? AND (role = 'organizer' OR organizer_until >= ?)", g.id, sender, Math.min(seq, Number.MAX_SAFE_INTEGER)));
    // Newest wins; the same moment is settled by account id, so every phone agrees.
    const newer = (row: { at: number; by: string } | null) => !row || at > row.at || (at === row.at && sender > (row.by || uid));
    if (g.room_of) {
      if (!['profile', 'vouch', 'item'].includes(p.t)) return;
      // In a room, who may have the key is said again after each change of key. Old words for someone who has
      // left the room must not get them the new one, even if the server lists them again.
      if (p.t !== 'item' && epoch < g.epoch) return;
    }
    // The same for someone who has left any group: what was said about them before does not bring them back.
    const gone = ['profile', 'vouch', 'known'].includes(p.t) ? await setting<Record<string, number>>(`gone:${g.id}`, {}) : {};
    const stale = (user: string) => epoch <= (gone[user] ?? -1);
    switch (p.t) {
      case 'profile': {
        // Only someone holding the group key can write this, signed with the keys this phone has for them.
        const peer = by ? await db.getFirstAsync<{ sign_pub: string; box_pub: string }>('SELECT sign_pub, box_pub FROM peers WHERE user_id = ?', sender) : null;
        if (peer && p.box === peer.box_pub && !stale(sender)) await vouch(g.id, sender, peer.sign_pub, peer.box_pub, false);
        if (!p.name) return;
        await db.runAsync('UPDATE members SET name = ?, name_at = ? WHERE group_id = ? AND user_id = ? AND name_at < ?', String(p.name).slice(0, 60), at, g.id, sender, at);
        if (g.kind === CONNECTION && by) await linkPerson(sender, p.name);
        return;
      }
      case 'vouch': {
        if (!by || p.user === uid || !isKey(p.user) || !isKey(p.sign) || !isKey(p.box) || stale(p.user)) return;
        // A member vouches with the keys they checked. Their word never changes the keys this phone holds, nor holds
        // back the person's messages: otherwise any member could silence another by naming false keys.
        const known = (await db.getFirstAsync<{ sign_pub: string; box_pub: string }>('SELECT sign_pub, box_pub FROM peers WHERE user_id = ?', p.user))
          ?? (await db.getFirstAsync<{ sign_pub: string; box_pub: string }>('SELECT sign_pub, box_pub FROM vouches WHERE group_id = ? AND user_id = ?', g.id, p.user));
        if (known && (known.sign_pub !== p.sign || known.box_pub !== p.box)) return;
        await vouch(g.id, p.user, p.sign, p.box, false);
        return;
      }
      case 'known': {
        const list = by ? null : openSealed<[string, string][]>(me, String(p.d), `rn/known/v1|${g.remote_id}`);
        if (!Array.isArray(list)) return;
        const all = new Map([...(await setting<[string, string][]>(`known:${g.id}`, [])), ...list.filter((x) => Array.isArray(x) && isKey(x[0]) && isKey(x[1]) && !stale(x[0]))]);
        await saveSetting(`known:${g.id}`, [...all].slice(-2 * KNOWN));
        return;
      }
      case 'checkin': {
        if (!['safe', 'help', 'auto'].includes(p.status)) return;
        const old = await db.getFirstAsync<{ at: number; status: Status }>('SELECT at, status FROM checkins WHERE group_id = ? AND user_id = ?', g.id, sender);
        if (old && p.status === 'auto' && (old.at >= at || answerHolds(old.status, at - old.at))) return;
        if (old && p.status !== 'auto' && old.at >= at && !(old.status === 'auto' && answerHolds(p.status, old.at - at))) return;
        await db.runAsync('INSERT OR REPLACE INTO checkins (group_id, user_id, status, message, at) VALUES (?, ?, ?, ?, ?)', g.id, sender, p.status, String(p.message).slice(0, 500), at);
        if (by && p.status !== 'auto') {
          await db.runAsync('UPDATE people SET status = ?, status_at = ? WHERE remote_user = ? AND coalesce(status_at, 0) < ?', p.status, at, sender, at);
        }
        return;
      }
      case 'rollcall': {
        if (!organizer) return;
        const old = await db.getFirstAsync<{ at: number; by: string; group_id: string }>('SELECT at, by, group_id FROM rollcalls WHERE id = ?', p.id);
        if (!newer(old) || (old && old.group_id !== g.id)) return;
        await db.runAsync('INSERT OR REPLACE INTO rollcalls (id, group_id, by, started_at, ended, at) VALUES (?, ?, ?, ?, ?, ?)', p.id, g.id, by, Math.min(p.started, now()), p.ended ? 1 : 0, at);
        return;
      }
      case 'assign': {
        const rc = await db.getFirstAsync('SELECT id FROM rollcalls WHERE id = ? AND group_id = ?', p.rollcall, g.id);
        const old = await db.getFirstAsync<{ at: number; by: string }>('SELECT at, by FROM assigns WHERE rollcall = ? AND target = ?', p.rollcall, p.target);
        if (!organizer || !rc || !newer(old)) return;
        await db.runAsync('INSERT OR REPLACE INTO assigns (rollcall, target, helper, at, by) VALUES (?, ?, ?, ?, ?)', p.rollcall, p.target, p.helper, at, by);
        return;
      }
      case 'paper': {
        const old = await db.getFirstAsync<{ at: number; by: string; group_id: string }>('SELECT at, by, group_id FROM paper WHERE id = ?', p.id);
        if (!organizer || !newer(old) || (old && old.group_id !== g.id)) return;
        await db.runAsync(
          `INSERT INTO paper (id, group_id, name, phone, buddy, removed, at, by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET name = excluded.name, phone = excluded.phone, buddy = excluded.buddy, removed = excluded.removed, at = excluded.at, by = excluded.by`,
          p.id, g.id, String(p.name).slice(0, 80), String(p.phone).slice(0, 40), String(p.buddy).slice(0, 80), p.removed ? 1 : 0, at, by,
        );
        return;
      }
      case 'paperstatus': {
        const old = await db.getFirstAsync<{ status_at: number; status_by: string }>('SELECT status_at, status_by FROM paper WHERE id = ? AND group_id = ?', p.id, g.id);
        if (!old || !newer({ at: old.status_at, by: old.status_by }) || !['safe', 'help', 'unknown'].includes(p.status)) return;
        await db.runAsync('UPDATE paper SET status = ?, status_at = ?, status_by = ? WHERE id = ?', p.status, at, by, p.id);
        return;
      }
      case 'item': {
        const rule = ROOM_KINDS.includes(p.kind) === !!g.room_of ? ITEM_RULES[p.kind] : undefined;
        const old = await db.getFirstAsync<{ at: number; by: string; owner: string; group_id: string; kind: string }>('SELECT * FROM items WHERE id = ?', p.id);
        if (!rule || !newer(old) || (old && (old.group_id !== g.id || old.kind !== p.kind))) return;
        if (PRIVATE_KINDS.includes(p.kind) && g.kind !== CONNECTION) return;
        if ((p.kind === 'log' || p.kind === 'room') && (old || p.removed)) return;
        if (p.kind === 'total' && by && !(await db.getFirstAsync('SELECT 1 FROM members WHERE group_id = ? AND user_id = ?', g.id, sender))) return;
        const mine = !old || (old.owner || uid) === sender;
        // An organizer can take something down, but not put words in someone's mouth.
        if (rule === 'organizer' ? !organizer : rule === 'owner' && !mine && !(organizer && p.removed)) return;
        const data = p.removed ? {} : (JSON.parse(p.data) as unknown);
        if (!data || typeof data !== 'object' || Array.isArray(data) || String(p.data).length > (PHOTO_KINDS.includes(p.kind) ? 16_000 : 4000)) return;
        await db.runAsync(
          `INSERT INTO items (id, group_id, kind, data, owner, removed, at, by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET data = excluded.data, removed = excluded.removed, at = excluded.at, by = excluded.by`,
          p.id, g.id, p.kind, JSON.stringify(data), by, p.removed ? 1 : 0, at, by,
        );
        // Say that it arrived, so the sender knows whose phone has it. Its other parts need no receipt of their own.
        if (by && p.kind === 'sheet' && !('of' in data)) await db.runAsync(
          `INSERT INTO items (id, group_id, kind, data, removed, at) VALUES (?, ?, 'got', ?, ?, ?)
           ON CONFLICT (id) DO UPDATE SET data = excluded.data, removed = excluded.removed, at = excluded.at WHERE owner = '' AND group_id = excluded.group_id`,
          gotId(p.id), g.id, JSON.stringify(p.removed ? {} : { at }), p.removed ? 1 : 0, at,
        );
        return;
      }
      case 'setup': {
        if (!organizer || typeof p.key !== 'string' || !SETUP_KEY.test(p.key) || String(p.data).length > 2000) return;
        if (!newer(await db.getFirstAsync<{ at: number; by: string }>('SELECT at, by FROM setup WHERE group_id = ? AND key = ?', g.id, p.key))) return;
        const data = JSON.parse(p.data) as unknown;
        if (!data || typeof data !== 'object' || Array.isArray(data)) return;
        await db.runAsync('INSERT OR REPLACE INTO setup (group_id, key, data, at, by) VALUES (?, ?, ?, ?, ?)', g.id, p.key, JSON.stringify(data), at, by);
        return;
      }
      case 'plan': {
        // In a family everyone may change the plan. Anywhere else, only an organizer.
        if (!(organizer || anyonePlans(g.kind)) || typeof p.plan !== 'string' || typeof p.key !== 'string' || !PLAN_KEY.test(p.plan) || !PLAN_KEY.test(p.key) || String(p.data).length > PLAN_MAX) return;
        if (!newer(await db.getFirstAsync<{ at: number; by: string }>('SELECT at, by FROM plans WHERE group_id = ? AND plan = ? AND key = ?', g.id, p.plan, p.key))) return;
        const data = JSON.parse(p.data) as unknown;
        if (!data || typeof data !== 'object' || Array.isArray(data)) return;
        await db.runAsync('INSERT OR REPLACE INTO plans (group_id, plan, key, data, at, by) VALUES (?, ?, ?, ?, ?, ?)', g.id, p.plan, p.key, JSON.stringify(data), at, by);
        return;
      }
      case 'timer':
        if (!by || !Number.isFinite(p.due)) return;
        await db.runAsync(
          `INSERT INTO timers (group_id, user_id, due, note, done, at, trip) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT (group_id, user_id) DO UPDATE SET due = excluded.due, note = excluded.note, done = excluded.done, at = excluded.at, trip = excluded.trip WHERE excluded.at > timers.at`,
          g.id, sender, Math.min(p.due, at + TIMER_MAX), String(p.note).slice(0, 200), p.done ? 1 : 0, at, p.done || !tripOf(p.trip) ? '' : JSON.stringify(tripOf(p.trip)),
        );
        return;
      case 'seen':
        // `at` is the time on the timer that arrived, so an old receipt never counts for a new timer.
        if (by && p.user === uid) await db.runAsync('INSERT OR REPLACE INTO timer_seen (group_id, user_id, at) VALUES (?, ?, ?)', g.id, sender, at);
        return;
      case 'location': {
        if (!by || at < now() - LOCATION_KEPT) return;
        const real = Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat!) <= 90 && Math.abs(p.lon!) <= 180;
        if (!real && p.lat !== null) return;
        await db.runAsync(
          `INSERT INTO locations (group_id, user_id, lat, lon, exact, at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (group_id, user_id) DO UPDATE SET lat = excluded.lat, lon = excluded.lon, exact = excluded.exact, at = excluded.at WHERE excluded.at > locations.at`,
          g.id, sender, p.lat, p.lon, p.exact ? 1 : 0, at,
        );
        return;
      }
      case 'answer': {
        const on = await db.getFirstAsync('SELECT id FROM groups WHERE id = ? AND household = 1', g.id);
        if (!on || typeof p.step !== 'string' || typeof p.key !== 'string' || typeof p.value !== 'string') return;
        if (!shared(p.step) || p.step.length > 100 || p.key.length > 100 || p.value.length > 4000) return;
        const old = await db.getFirstAsync<{ at: number; by: string }>('SELECT at, by FROM answers WHERE step = ? AND key = ?', p.step, p.key);
        if (!newer(old)) return;
        JSON.parse(p.value); // refuse anything the app could not read back
        await db.runAsync('INSERT OR REPLACE INTO answers (step, key, value, at, by) VALUES (?, ?, ?, ?, ?)', p.step, p.key, p.value, at, by);
        return;
      }
    }
  }

  // ---------------------------------------------------------- sync: sending
  async function send(g: LocalGroup, id: string, p: Payload, uid: string, expires: number | null): Promise<boolean> {
    const key = await keyFor(g.remote_id!, g.epoch);
    if (!key) return false;
    const slot = { group: g.remote_id!, epoch: g.epoch, sender: uid, id };
    const body = sealMessage(key, me, slot, p);
    const r = await server().from('envelopes').upsert(
      { group_id: slot.group, sender: uid, id, epoch: slot.epoch, body, expires_at: expires ? new Date(expires).toISOString() : null },
      { onConflict: 'group_id,sender,id' },
    );
    if (!r.error) {
      if (p.t === 'checkin') await keep({ g: slot.group, s: uid, i: id, e: slot.epoch, b: body, x: expires }, { mine: true, prio: 1, uploaded: true });
      return true;
    }
    if (r.status === 403) return false; // the key has just changed: the next pass uses the new one
    check(r as Res<unknown>);
    return false;
  }

  /** Check-ins go to every group where this person shares their status. */
  async function flushOutbox(uid: string) {
    await db.runAsync("UPDATE outbox SET done = 1, via = coalesce(via, 'expired') WHERE done = 0 AND created_at < ?", now() - CHECKIN_FRESH);
    const waiting = await db.getAllAsync<{ id: number; uid: string | null; kind: string; body: string; created_at: number; delivered: string }>(
      "SELECT * FROM outbox WHERE done = 0 AND kind IN ('checkin', 'help', 'auto') ORDER BY created_at",
    );
    if (!waiting.length) return;
    const groups = await db.getAllAsync<LocalGroup>("SELECT * FROM groups WHERE share_status = 1 AND state IN ('active', 'joining', 'pending')");
    const sent: string[] = [];
    for (const m of waiting) {
      const id = m.uid ?? uuid();
      if (!m.uid) await db.runAsync('UPDATE outbox SET uid = ? WHERE id = ?', id, m.id);
      const delivered = new Set(JSON.parse(m.delivered) as string[]);
      const status: Status = m.kind === 'checkin' ? 'safe' : m.kind === 'help' ? 'help' : 'auto';
      let left = 0;
      for (const g of groups) {
        if (delivered.has(g.id)) continue;
        if (g.state === 'active' && (await send(g, id, { t: 'checkin', status, message: m.body, at: m.created_at }, uid, m.created_at + CHECKIN_KEPT))) {
          delivered.add(g.id);
          if (!sent.includes(id)) sent.push(id);
          await db.runAsync("UPDATE outbox SET delivered = ?, sent_at = coalesce(sent_at, ?), via = 'internet' WHERE id = ?", JSON.stringify([...delivered]), now(), m.id);
        } else left++;
      }
      if (delivered.size && !left) await db.runAsync('UPDATE outbox SET done = 1 WHERE id = ?', m.id);
    }
    // Asks for a generic "someone has an update" notification. Never required for delivery.
    notify(sent);
  }
  function notify(envelopes: string[]) {
    if (envelopes.length) server().functions.invoke('notify', { body: { envelopes } }).then(() => {}, () => {});
  }

  const shared = (step: string) => !step.startsWith('org-') && step !== 'recovery' && !PERSONAL.includes(step);
  const ORGANIZERS = "SELECT user_id FROM members WHERE group_id = ? AND role = 'organizer' AND status = 'active'";
  /** The one organizer whose phone looks after what belongs to nobody. */
  const isFirst = async (g: LocalGroup, uid: string) =>
    (await db.getFirstAsync<{ user_id: string }>(`${ORGANIZERS} ORDER BY user_id LIMIT 1`, g.id))?.user_id === uid;
  /**
   * Setup, meetings, places, tasks and news belong to the group, so they must outlast the organizer who made them.
   * Each phone sends only its own changes, and someone who joins after an organizer left or stepped down could not
   * read theirs. One organizer's phone takes those over. The record of what organizers did is never taken over.
   */
  async function adopt(g: LocalGroup, uid: string) {
    if (!(await isFirst(g, uid))) return;
    await db.runAsync(`UPDATE setup SET by = '' WHERE group_id = ? AND by != '' AND by NOT IN (${ORGANIZERS})`, g.id, g.id);
    // In a family, anyone may have changed the plan, so only what someone who left wrote is taken over.
    await db.runAsync(
      `UPDATE plans SET by = '' WHERE group_id = ? AND by != '' AND by NOT IN (${anyonePlans(g.kind) ? "SELECT user_id FROM members WHERE group_id = ? AND status = 'active'" : ORGANIZERS})`, g.id, g.id,
    );
    // Also what they took down, or it would come back for people who join later.
    await db.runAsync(
      `UPDATE items SET by = '' WHERE group_id = ? AND by != '' AND kind != 'log' AND by NOT IN (${ORGANIZERS}) AND (kind IN (${ORGANIZER_KINDS}) OR (removed = 1 AND by != owner AND kind != 'pantry'))`, g.id, g.id,
    );
  }
  /** After handing over in a group where only organizers see members: forgets what only organizers may see. */
  async function putAway(g: LocalGroup, uid: string, theirs: RemoteMember[]) {
    for (const t of ['invites', 'invite_uses']) await db.runAsync(`DELETE FROM ${t} WHERE group_id = ?`, g.id);
    await forgetRoom(g.id);
    if (!g.broadcast) return;
    const keep = theirs.filter((m) => m.role === 'organizer' || m.user_id === uid).map((m) => m.user_id);
    for (const i of await db.getAllAsync<{ id: string; owner: string }>(`SELECT id, owner FROM items WHERE group_id = ? AND owner != '' AND kind NOT IN (${ORGANIZER_KINDS})`, g.id))
      if (!keep.includes(i.owner)) await db.runAsync('DELETE FROM items WHERE id = ?', i.id);
  }
  /** Sends whatever this phone wrote that a group does not have yet, or has only under an old key. */
  async function publish(uid: string, only?: string) {
    if (!only) await countUp(uid);
    const name = await myName();
    const nameAt = await setting('myNameAt', 1);
    const timer = await setting<MyTimer | null>('timer', null);
    const where = await setting<MyLocation | null>('location', null);
    for (const g of await db.getAllAsync<LocalGroup>("SELECT * FROM groups WHERE state = 'active'")) {
      // A group that was not brought up to date may have a newer key, made because someone was removed.
      if (only && g.id !== only && g.room_of !== only) continue;
      const out: [string, Payload, number?][] = [];
      // Always sent, even without a name: it is how the others know this phone holds the key (see vouch).
      out.push(['profile|v2', { t: 'profile', name, box: me.boxPub, at: nameAt }]);
      for (const v of await db.getAllAsync<{ user_id: string; sign_pub: string; box_pub: string }>('SELECT * FROM vouches WHERE group_id = ? AND mine = 1', g.id))
        out.push([`vouch|${v.user_id}`, { t: 'vouch', user: v.user_id, sign: v.sign_pub, box: v.box_pub, at: 1 }]);
      const self = await known(g, uid);
      if (self) out.push(['known', self]);
      for (const r of await db.getAllAsync<{ id: string; started_at: number; ended: number; at: number }>("SELECT * FROM rollcalls WHERE group_id = ? AND by = ''", g.id))
        out.push([`rollcall|${r.id}`, { t: 'rollcall', id: r.id, started: r.started_at, ended: !!r.ended, at: r.at }]);
      for (const a of await db.getAllAsync<{ rollcall: string; target: string; helper: string; at: number }>(
        "SELECT a.* FROM assigns a JOIN rollcalls r ON r.id = a.rollcall WHERE r.group_id = ? AND a.by = ''", g.id))
        out.push([`assign|${a.rollcall}|${a.target}`, { t: 'assign', rollcall: a.rollcall, target: a.target, helper: a.helper, at: a.at }]);
      for (const p of await db.getAllAsync<{ id: string; name: string; phone: string; buddy: string; removed: number; at: number; by: string; status: 'safe' | 'help' | 'unknown'; status_at: number; status_by: string }>(
        'SELECT * FROM paper WHERE group_id = ?', g.id)) {
        // The private note stays on the phone where it was written.
        if (!p.by) out.push([`paper|${p.id}`, { t: 'paper', id: p.id, name: p.name, phone: p.phone, buddy: p.buddy, removed: !!p.removed, at: p.at }]);
        if (!p.status_by && p.status_at) out.push([`paperstatus|${p.id}`, { t: 'paperstatus', id: p.id, status: p.status, at: p.status_at }]);
      }
      if (g.household) for (const a of await db.getAllAsync<{ step: string; key: string; value: string; at: number }>("SELECT * FROM answers WHERE by = ''"))
        if (shared(a.step)) out.push([`answer|${a.step}|${a.key}`, { t: 'answer', step: a.step, key: a.key, value: a.value, at: a.at }]);

      if (g.role === 'organizer') await adopt(g, uid);
      const adopted = new Set<string>();
      for (const i of await db.getAllAsync<{ id: string; kind: string; data: string; removed: number; at: number; owner: string }>("SELECT * FROM items WHERE group_id = ? AND by = ''", g.id)) {
        if (PRIVATE_KINDS.includes(i.kind) && !i.removed && !(await isPrivate(g.id))) continue;
        if (i.owner) adopted.add(i.id);
        out.push([`item|${i.id}`, { t: 'item', id: i.id, kind: i.kind, data: i.data, removed: !!i.removed, at: i.at }]);
      }

      if (g.role === 'organizer') {
        for (const s of await db.getAllAsync<{ key: string; data: string; at: number }>("SELECT * FROM setup WHERE group_id = ? AND by = ''", g.id))
          out.push([`setup|${s.key}`, { t: 'setup', key: s.key, data: s.data, at: s.at }]);
      }
      if (g.role === 'organizer' || anyonePlans(g.kind)) {
        for (const c of await db.getAllAsync<{ plan: string; key: string; data: string; at: number }>("SELECT * FROM plans WHERE group_id = ? AND by = ''", g.id))
          out.push([`plan|${c.plan}|${c.key}`, { t: 'plan', plan: c.plan, key: c.key, data: c.data, at: c.at }]);
      }

      const done = new Map((await db.getAllAsync<{ key: string; epoch: number; at: number }>('SELECT * FROM published WHERE group_id = ?', g.id)).map((r) => [r.key, r]));
      // A finished timer or a stopped location only goes to a group that had it. Turning sharing off counts as stopping.
      const latest = (key: string, at: number) => Math.max(at, (done.get(key)?.at ?? 0) + 1);
      // Trip details stay out of groups where people do not know who else would see them.
      const { trip, ...bare } = timer ?? ({} as MyTimer);
      if (timer && !timer.done && g.share_status) out.push(['timer', { t: 'timer', ...bare, ...(trip && !g.broadcast ? { trip } : {}), at: done.has('timer-off') ? latest('timer', timer.at) : timer.at }, timer.due + CHECKIN_KEPT]);
      else if (timer && done.has('timer') && !done.has('timer-off')) out.push(['timer', { t: 'timer', ...bare, done: true, at: latest('timer', timer.at) }, now() + CHECKIN_KEPT]);
      for (const x of await db.getAllAsync<{ user_id: string; at: number }>('SELECT user_id, at FROM timers WHERE group_id = ? AND done = 0 AND due > ?', g.id, now() - DAY))
        out.push([`seen|${x.user_id}`, { t: 'seen', user: x.user_id, at: x.at }, now() + CHECKIN_KEPT]);
      if (where && where.lat !== null && where.lon !== null && g.share_location && where.at > now() - LOCATION_KEPT) {
        const exact = g.share_location === 2;
        out.push(['location', { t: 'location', lat: exact ? where.lat : rough(where.lat), lon: exact ? where.lon : rough(where.lon), exact, at: done.has('location-off') ? latest('location', where.at) : where.at }, where.at + LOCATION_KEPT]);
      } else if (where && done.has('location') && !done.has('location-off')) {
        out.push(['location', { t: 'location', lat: null, lon: null, exact: false, at: latest('location', where.at) }, now() + LOCATION_KEPT]);
      }
      for (const [key, p, expires] of out) {
        const d = done.get(key);
        if (d && d.epoch === g.epoch && d.at >= p.at) continue;
        const id = recordId(me, g.remote_id!, p.t === 'timer' ? `timer|${timer!.id}` : key);
        if (!(await send(g, id, p, uid, expires ?? null))) break;
        await db.runAsync('INSERT OR REPLACE INTO published (group_id, key, epoch, at) VALUES (?, ?, ?, ?)', g.id, key, g.epoch, p.at);
        if (p.t === 'timer' || p.t === 'location') {
          // Remember that the last word was "stopped", so it is said once.
          if (p.t === 'timer' ? p.done : p.lat === null) await db.runAsync('INSERT OR REPLACE INTO published (group_id, key, epoch, at) VALUES (?, ?, 0, ?)', g.id, `${key}-off`, p.at);
          else await db.runAsync('DELETE FROM published WHERE group_id = ? AND key = ?', g.id, `${key}-off`);
        }
        if ((p.t === 'rollcall' && !p.ended && !d) || (p.t === 'timer' && !p.done)
          || (p.t === 'item' && !p.removed && !d && !adopted.has(p.id) && (p.kind === 'notice' || p.kind === 'drill'))) notify([id]);
      }
      // Stopped sharing the plan: take this phone's answers back.
      if (!g.household) for (const key of done.keys()) if (key.startsWith('answer|')) {
        check(await server().from('envelopes').delete().eq('group_id', g.remote_id!).eq('sender', uid).eq('id', recordId(me, g.remote_id!, key)));
        await db.runAsync('DELETE FROM published WHERE group_id = ? AND key = ?', g.id, key);
      }
    }
  }

  // ------------------------------------------------------- phone to phone
  // The same sealed envelopes the server holds, carried by phones (docs/phone-to-phone.md).

  /** Holds an envelope to pass on. Returns false when it was already here or is not worth keeping. */
  async function keep(c: Carried, o: { mine?: boolean; prio?: number; uploaded?: boolean } = {}): Promise<boolean> {
    if (c.x !== null && c.x < now()) return false;
    const digest = envelopeDigest(c.g, c.s, c.i, c.e, c.b);
    const r = await db.runAsync(
      `INSERT OR IGNORE INTO relay (digest, group_id, sender, id, epoch, body, expires_at, at, prio, mine, uploaded) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      digest, c.g, c.s, c.i, c.e, c.b, c.x, now(), o.prio ?? 0, o.mine ? 1 : 0, o.uploaded ? 1 : 0,
    );
    if (o.uploaded && !r.changes) await db.runAsync('UPDATE relay SET uploaded = 1 WHERE digest = ?', digest);
    return r.changes > 0;
  }
  /** Drops what has expired or is too old, then the oldest of what this phone only carries for others, to stay within the limits. */
  async function trimRelay() {
    await db.runAsync('DELETE FROM relay WHERE (expires_at IS NOT NULL AND expires_at < ?) OR at < ?', now(), now() - CARRY_FOR);
    const mineGroups = "SELECT remote_id FROM groups WHERE remote_id IS NOT NULL AND state != 'left'";
    for (;;) {
      const t = await db.getFirstAsync<{ n: number; size: number }>('SELECT count(*) AS n, coalesce(sum(length(body)), 0) AS size FROM relay');
      if (!t || (t.n <= CARRY_COUNT && t.size <= CARRY_BYTES)) return;
      const r = await db.runAsync(
        `DELETE FROM relay WHERE digest IN (SELECT digest FROM relay ORDER BY mine DESC, group_id IN (${mineGroups}), prio, at LIMIT ?)`,
        Math.max(1, Math.ceil(t.n / 20)),
      );
      if (!r.changes) return;
    }
  }

  /** Seals waiting check-ins for phones nearby. Works with no connection; the server later gets the same message, once. */
  async function relayOutbox() {
    const uid = await myUser();
    if (!uid) return; // never online, so no group could have a key yet
    const waiting = await db.getAllAsync<{ id: number; uid: string | null; kind: string; body: string; created_at: number }>(
      "SELECT * FROM outbox WHERE done = 0 AND kind IN ('checkin', 'help', 'auto') AND created_at > ?", now() - CHECKIN_FRESH,
    );
    const groups = await db.getAllAsync<LocalGroup>("SELECT * FROM groups WHERE share_status = 1 AND state = 'active' AND remote_id IS NOT NULL");
    for (const m of waiting) {
      const id = m.uid ?? uuid();
      if (!m.uid) await db.runAsync('UPDATE outbox SET uid = ? WHERE id = ?', id, m.id);
      const status: Status = m.kind === 'checkin' ? 'safe' : m.kind === 'help' ? 'help' : 'auto';
      for (const g of groups) {
        if (await db.getFirstAsync('SELECT digest FROM relay WHERE group_id = ? AND sender = ? AND id = ?', g.remote_id, uid, id)) continue;
        const key = await keyFor(g.remote_id!, g.epoch);
        if (!key) continue;
        const slot = { group: g.remote_id!, epoch: g.epoch, sender: uid, id };
        const body = sealMessage(key, me, slot, { t: 'checkin', status, message: m.body, at: m.created_at } satisfies Payload);
        await keep({ g: slot.group, s: uid, i: id, e: g.epoch, b: body, x: m.created_at + CHECKIN_KEPT }, { mine: true, prio: 1 });
      }
    }
  }

  /** Step 1 of an exchange: what this phone holds. */
  async function relayOffer(): Promise<RelayOffer> {
    await relayOutbox();
    await trimRelay();
    const salt = toB64(randomBytes(16));
    // Check-ins and calls for help first: the other phone asks for the first 500 it lacks.
    const rows = await db.getAllAsync<{ digest: string }>('SELECT digest FROM relay ORDER BY prio DESC, at DESC');
    return { v: 1, salt, have: rows.map((r) => relayTag(salt, r.digest)) };
  }
  /** Step 2: of what the other phone holds, the tags this phone lacks. */
  async function relayWant(offer: RelayOffer): Promise<string[]> {
    if (offer?.v !== 1 || typeof offer.salt !== 'string' || !Array.isArray(offer.have)) return [];
    const mine = new Set((await db.getAllAsync<{ digest: string }>('SELECT digest FROM relay')).map((r) => relayTag(offer.salt, r.digest)));
    return offer.have.filter((t) => typeof t === 'string' && !mine.has(t)).slice(0, 500);
  }
  /** Step 3: the envelopes the other phone asked for, check-ins first, within a size budget. */
  async function relayGive(salt: string, want: string[], maxBytes = 200_000): Promise<Carried[]> {
    const asked = new Set(want);
    const out: Carried[] = [];
    let size = 0;
    for (const r of await db.getAllAsync<{ digest: string; group_id: string; sender: string; id: string; epoch: number; body: string; expires_at: number | null }>(
      'SELECT * FROM relay ORDER BY prio DESC, at DESC')) {
      if (!asked.has(relayTag(salt, r.digest))) continue;
      if (size + r.body.length > maxBytes) break;
      size += r.body.length;
      out.push({ g: r.group_id, s: r.sender, i: r.id, e: r.epoch, b: r.body, x: r.expires_at });
    }
    return out;
  }
  /** Step 4: takes in envelopes from another phone, opens those for this phone's groups, and keeps the rest to pass on. */
  async function relayTake(items: Carried[], o: { carry?: boolean } = {}): Promise<{ opened: number; kept: number }> {
    const uid = await myUser();
    // Scanning someone's code on purpose is agreeing to carry it.
    const carry = o.carry ?? (await setting('carryForOthers', false));
    let opened = 0;
    let kept = 0;
    for (const c of Array.isArray(items) ? items.slice(0, 500) : []) {
      if (!c || !UUID.test(String(c.g)) || !UUID.test(String(c.s)) || !UUID.test(String(c.i))) continue;
      if (!Number.isInteger(c.e) || c.e < 1 || typeof c.b !== 'string' || c.b.length > 24000) continue;
      if (c.x !== null && (!Number.isFinite(c.x) || c.x < now())) continue;
      const g = await db.getFirstAsync<LocalGroup>("SELECT * FROM groups WHERE remote_id = ? AND state = 'active'", c.g);
      if (!g && !carry) continue;
      const isNew = await keep(c);
      if (isNew) kept++;
      if (!g || !isNew || c.s === uid) continue;
      const peer = await db.getFirstAsync<{ blocked: number; new_sign: string | null }>('SELECT blocked, new_sign FROM peers WHERE user_id = ?', c.s);
      if (peer?.blocked || peer?.new_sign) continue;
      const [key, sign] = [await keyFor(c.g, c.e), await signerOf(c.s, uid)];
      if (!key || !sign) continue;
      const p = openMessage<Payload>(key, sign, { group: c.g, epoch: c.e, sender: c.s, id: c.i }, c.b);
      if (!p) continue;
      if (p.t === 'checkin') await db.runAsync('UPDATE relay SET prio = 1 WHERE digest = ?', envelopeDigest(c.g, c.s, c.i, c.e, c.b));
      await apply(g, c.s, uid, p, Infinity, c.e).catch(() => {});
      opened++;
    }
    if (kept) {
      await trimRelay();
      refreshed();
      changed(); // hand them in at the next connection
    }
    return { opened, kept };
  }
  /** For a QR code: this phone's own waiting check-ins first, then other calls for help, within `maxChars`. */
  async function relayPack(maxChars = 2000): Promise<Carried[]> {
    await relayOutbox();
    const out: Carried[] = [];
    let size = 0;
    for (const r of await db.getAllAsync<{ group_id: string; sender: string; id: string; epoch: number; body: string; expires_at: number | null }>(
      'SELECT * FROM relay WHERE prio = 1 AND (expires_at IS NULL OR expires_at > ?) ORDER BY mine DESC, at DESC', now())) {
      if (size + r.body.length + 120 > maxChars) continue;
      size += r.body.length + 120;
      out.push({ g: r.group_id, s: r.sender, i: r.id, e: r.epoch, b: r.body, x: r.expires_at });
    }
    return out;
  }

  /** Hands in what other phones gave this one, so people online hear it too. */
  async function uploadRelay() {
    for (;;) {
      const rows = await db.getAllAsync<{ digest: string; group_id: string; sender: string; id: string; epoch: number; body: string; expires_at: number | null }>(
        'SELECT * FROM relay WHERE uploaded = 0 ORDER BY prio DESC, at LIMIT 100');
      if (!rows.length) return;
      await call('relay_envelopes', { p: rows.map((r) => ({ g: r.group_id, s: r.sender, i: r.id, e: r.epoch, b: r.body, x: r.expires_at })) });
      for (const r of rows) await db.runAsync('UPDATE relay SET uploaded = 1 WHERE digest = ?', r.digest);
      if (rows.length < 100) return;
    }
  }

  let running: Promise<boolean> | null = null;
  let again = false;
  /** With `only`, brings just that group and its room up to date, for something a person is waiting for. */
  async function pass(only?: string): Promise<boolean> {
    if (!sb || !online()) return false;
    // Someone who has not joined, shared or connected anything never touches the server.
    const needed = await db.getFirstAsync("SELECT 1 FROM ops WHERE error IS NULL UNION SELECT 1 FROM groups WHERE remote_id IS NOT NULL AND state != 'left' UNION SELECT 1 FROM settings WHERE key = 'account' UNION SELECT 1 FROM relay WHERE uploaded = 0");
    if (!needed) return true;
    await db.runAsync('DELETE FROM locations WHERE at < ?', now() - LOCATION_KEPT);
    try {
      const uid = await ensureUser();
      await runOps(uid);
      await uploadRelay();
      await flushOutbox(uid); // first, with the key we have: a check-in should not wait for everything else
      if (only) {
        const remote = (await group(only))?.remote_id;
        if (!remote) return false;
        await pullGroups(uid, remote);
        await publish(uid, only);
        return true;
      }
      await pullGroups(uid);
      await flushOutbox(uid);
      await publish(uid);
      await renewListings();
      await saveSetting('lastSync', now());
      return true;
    } catch (e) {
      await saveSetting('lastSyncError', (e as Error).message);
      return false;
    } finally {
      refreshed();
    }
  }
  /** One thing at a time talks to the server. A sync asked for meanwhile comes after it. */
  function takeTurn(first: () => Promise<boolean>): Promise<boolean> {
    running = (async () => {
      let ok = await first();
      while (again) {
        again = false;
        ok = await pass();
      }
      return ok;
    })().finally(() => {
      running = null;
    });
    return running;
  }
  function sync(): Promise<boolean> {
    if (!running) return takeTurn(() => pass());
    again = true;
    return running;
  }

  return {
    me, sync, ensureUser, goOnline, invite, invitePayload, cancelInvite, newConnection, acceptPayload, previewCode, acceptCode, findGroups, listing, listGroup, unlistGroup, leave, removeMember,
    approve, makeOrganizer, stepDown, stayOrganizer, openRoom, letIntoRoom, linkTo, sendTotals, answerTotals, unlink, disconnect, setBlocked, setHousehold, setGroupInfo, setGroupPhoto, setKind, startRollcall, endRollcall, assign, savePaper, removePaper,
    setPaperStatus, pin, acceptNewKeys, saveItem, removeItem, setSetup, setPlan, givePlans, startTimer, endTimer, setLocation, shareLocation,
    relayOffer, relayWant, relayGive, relayTake, relayPack,
  };
}
export type Engine = ReturnType<typeof createEngine>;

/** Envelopes as the text of a QR code. Short field names keep it small. */
const RELAY_PREFIX = 'rn-relay:1:';
export const encodeCarried = (items: Carried[]) => RELAY_PREFIX + JSON.stringify(items.map((c) => [c.g, c.s, c.i, c.e, c.b, c.x]));
/** null when the text is not one of ours. */
export function decodeCarried(text: string): Carried[] | null {
  if (!text.startsWith(RELAY_PREFIX)) return null;
  try {
    const a = JSON.parse(text.slice(RELAY_PREFIX.length)) as unknown[];
    if (!Array.isArray(a)) return null;
    return a.filter(Array.isArray).map(([g, s, i, e, b, x]) => ({ g, s, i, e, b, x: x ?? null }) as Carried);
  } catch {
    return null;
  }
}
