// On-device database. The phone is the source of truth; sync to a server is
// optional and happens in the background when any connection exists.
import { meetingOf } from '../lib/core/meetings.ts';
import { toPass, type TotalsAnswers } from '../lib/core/links.ts';
import { answersTask } from '../lib/core/news.ts';
import { everyday } from '../lib/core/places.ts';
import { REPAIR_KINDS, repairs, type Repair } from '../lib/core/repairs.ts';
import type { Facts, SetupData, SetupRows, TaskReply } from '../lib/core/setup.ts';
import type { DrillData } from '../lib/core/together.ts';
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { Circle } from '../content/recover';
import { changed, onRefresh } from './bus';
import { NAMED, TYPE } from '../lib/core/kind.ts';

export { migrate } from './schema';
export { changed } from './bus';
export function useQuery<T>(fn: (db: SQLiteDatabase) => Promise<T>, initial: T, deps: string = ''): T {
  const db = useSQLiteContext();
  const [data, setData] = useState<T>(initial);
  const load = useCallback(() => {
    fn(db).then(setData).catch(() => {});
    // `fn` is usually written inline; pass `deps` when it depends on something that changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, deps]);
  useEffect(() => {
    load();
    return onRefresh(load);
  }, [load]);
  return data;
}

// --- answers ---
export type AllAnswers = Record<string, Record<string, unknown>>;
export async function getAnswers(db: SQLiteDatabase): Promise<AllAnswers> {
  const rows = await db.getAllAsync<{ step: string; key: string; value: string }>('SELECT * FROM answers');
  const out: AllAnswers = {};
  for (const r of rows) (out[r.step] ??= {})[r.key] = JSON.parse(r.value);
  return out;
}
export async function setAnswer(db: SQLiteDatabase, step: string, key: string, value: unknown) {
  // `by` is empty for this phone; answers from the household carry their author.
  await db.runAsync("INSERT OR REPLACE INTO answers (step, key, value, at, by) VALUES (?, ?, ?, ?, '')", step, key, JSON.stringify(value), Date.now());
  changed();
}

// --- people ---
export type Status = 'safe' | 'help' | 'unknown';
export type Person = {
  id: string; name: string; role: string; circle: Circle; phone: string | null;
  status: Status; status_at: number | null; i_check_on: number; no_phone: number;
  key_contact: number; remote_user: string | null;
  /** The group member I said this is. Never proof of who they are, and never used for check-ins. */
  member_user: string | null;
};
export const getPeople = (db: SQLiteDatabase) => db.getAllAsync<Person>('SELECT * FROM people ORDER BY name');
const newId = (prefix: string) => `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
export async function addPerson(db: SQLiteDatabase, p: Pick<Person, 'name' | 'role' | 'circle'> & { phone?: string; iCheckOn?: boolean; noPhone?: boolean; keyContact?: boolean }) {
  const id = newId('p');
  await db.runAsync(
    'INSERT INTO people (id, name, role, circle, phone, i_check_on, no_phone, key_contact) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    id, p.name, p.role, p.circle, p.phone || null, p.iCheckOn ? 1 : 0, p.noPhone ? 1 : 0, p.keyContact ? 1 : 0,
  );
  changed();
  return id;
}
export async function updatePerson(db: SQLiteDatabase, id: string, p: Pick<Person, 'name' | 'role' | 'circle' | 'phone' | 'i_check_on' | 'no_phone' | 'key_contact'>) {
  await db.runAsync(
    'UPDATE people SET name = ?, role = ?, circle = ?, phone = ?, i_check_on = ?, no_phone = ?, key_contact = ? WHERE id = ?',
    p.name, p.role, p.circle, p.phone || null, p.i_check_on, p.no_phone, p.key_contact, id,
  );
  changed();
}
export async function removePerson(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM group_members WHERE person_id = ?', id);
  await db.runAsync('DELETE FROM files WHERE id = ?', `person:${id}`);
  await db.runAsync('DELETE FROM people WHERE id = ?', id);
  changed();
}
export async function setStatus(db: SQLiteDatabase, id: string, status: Status) {
  await db.runAsync('UPDATE people SET status = ?, status_at = ? WHERE id = ?', status, Date.now(), id);
  changed();
}

// --- record (damage log) ---
export type RecordEntry = { id: number; text: string; photos: string; created_at: number };
export const getRecord = (db: SQLiteDatabase) => db.getAllAsync<RecordEntry>('SELECT * FROM record ORDER BY created_at DESC');
export async function addRecord(db: SQLiteDatabase, text: string, photos: string[]) {
  await db.runAsync('INSERT INTO record (text, photos, created_at) VALUES (?, ?, ?)', text, JSON.stringify(photos), Date.now());
  changed();
}

// --- settings ---
export async function getSetting<T>(db: SQLiteDatabase, key: string, fallback: T): Promise<T> {
  const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return r ? (JSON.parse(r.value) as T) : fallback;
}
export async function setSetting(db: SQLiteDatabase, key: string, value: unknown) {
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, JSON.stringify(value));
  changed();
}

// --- groups: any scale, from a household to a whole region ---
export type Group = {
  id: string; name: string; kind: string; /** What people are told it is: a city or region says which. */ type: string; created_at: number;
  share_status: number; share_location: number; share_needs: number; members: number;
  remote_id: string | null; purpose: string; broadcast: number; household: number; epoch: number; role: 'organizer' | 'member';
  /** local: only on this phone. joining: waiting for a connection. pending: waiting for approval. left: removed. */
  state: 'local' | 'joining' | 'pending' | 'active' | 'left';
};
export const getGroups = (db: SQLiteDatabase) =>
  db.getAllAsync<Group>(
    `SELECT g.*, ${TYPE} AS type, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS members FROM groups g WHERE kind != 'Connection' AND room_of IS NULL ORDER BY created_at`,
  );
export async function getGroup(db: SQLiteDatabase, id: string) {
  const g = await db.getFirstAsync<Group>(
    `SELECT g.*, ${TYPE} AS type, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS members FROM groups g WHERE id = ?`, id,
  );
  const members = await db.getAllAsync<Person>(
    'SELECT p.* FROM people p JOIN group_members m ON m.person_id = p.id WHERE m.group_id = ? ORDER BY p.name', id,
  );
  return { group: g, members };
}
/** `quiet`: only organizers see members. `rows` is what the group already answered, by task. */
export async function addGroup(db: SQLiteDatabase, name: string, kind: string, o: { purpose?: string; quiet?: boolean; rows?: Record<string, unknown> } = {}) {
  const id = newId('g');
  await db.runAsync(
    'INSERT INTO groups (id, name, kind, created_at, share_status, share_location, share_needs, broadcast, purpose) VALUES (?, ?, ?, ?, 1, 0, 0, ?, ?)',
    id, name, kind, Date.now(), o.quiet ? 1 : 0, o.purpose ?? '',
  );
  for (const [key, v] of Object.entries(o.rows ?? {})) await db.runAsync('INSERT INTO setup (group_id, key, data, at) VALUES (?, ?, ?, ?)', id, key, JSON.stringify({ v, on: Date.now() }), Date.now());
  changed();
  return id;
}
/** Whether members see each other. Only before the first invitation: after that, people have joined on the strength of it. */
export async function setQuiet(db: SQLiteDatabase, id: string, quiet: boolean) {
  await db.runAsync("UPDATE groups SET broadcast = ? WHERE id = ? AND state = 'local'", quiet ? 1 : 0, id);
  changed();
}
export async function setGroupShare(db: SQLiteDatabase, id: string, field: 'share_status', on: boolean) {
  await db.runAsync(`UPDATE groups SET ${field} = ? WHERE id = ?`, on ? 1 : 0, id);
  changed();
}
export async function toggleMember(db: SQLiteDatabase, groupId: string, personId: string, on: boolean) {
  if (on) await db.runAsync('INSERT OR IGNORE INTO group_members (group_id, person_id) VALUES (?, ?)', groupId, personId);
  else await db.runAsync('DELETE FROM group_members WHERE group_id = ? AND person_id = ?', groupId, personId);
  changed();
}
// --- the shared side of a group: what other phones have sent ---
export type LiveMember = {
  user_id: string; role: 'organizer' | 'member'; status: 'active' | 'pending'; name: string; me: number;
  verified: number; keys_changed: number; blocked: number; sign_pub: string | null; checkin: Status | 'auto' | null; message: string | null; at: number | null;
};
export type Paper = { id: string; group_id: string; name: string; phone: string; buddy: string; note: string; status: Status; status_at: number };
export type Rollcall = { id: string; group_id: string; started_at: number; ended: number };
export async function getLive(db: SQLiteDatabase, groupId: string) {
  const uid = await getSetting(db, 'userId', '');
  const members = await db.getAllAsync<LiveMember>(
    `SELECT m.*, m.user_id = ? AS me, coalesce(p.verified, 0) AS verified, p.new_sign IS NOT NULL AS keys_changed, coalesce(p.blocked, 0) AS blocked,
       p.sign_pub, c.status AS checkin, c.message, c.at
     FROM members m LEFT JOIN peers p ON p.user_id = m.user_id LEFT JOIN checkins c ON c.group_id = m.group_id AND c.user_id = m.user_id
     WHERE m.group_id = ? ORDER BY m.name COLLATE NOCASE`, uid, groupId,
  );
  const paper = await db.getAllAsync<Paper>('SELECT * FROM paper WHERE group_id = ? AND removed = 0 ORDER BY name COLLATE NOCASE', groupId);
  const rollcall = await db.getFirstAsync<Rollcall>('SELECT * FROM rollcalls WHERE group_id = ? AND ended = 0 ORDER BY started_at DESC LIMIT 1', groupId);
  const helpers = rollcall ? await db.getAllAsync<{ target: string; helper: string }>('SELECT target, helper FROM assigns WHERE rollcall = ?', rollcall.id) : [];
  return { uid, members, paper, rollcall, helpers: Object.fromEntries(helpers.map((h) => [h.target, h.helper])) as Record<string, string> };
}
export const NO_LIVE: Awaited<ReturnType<typeof getLive>> = { uid: '', members: [], paper: [], rollcall: null, helpers: {} };

/** Open roll calls this person has not answered yet. They close by themselves after two days. */
export async function getUnanswered(db: SQLiteDatabase): Promise<(Rollcall & { name: string })[]> {
  const last = await db.getFirstAsync<{ at: number | null }>("SELECT max(created_at) AS at FROM outbox WHERE kind IN ('checkin', 'help')");
  return db.getAllAsync(
    `SELECT r.*, g.name FROM rollcalls r JOIN groups g ON g.id = r.group_id WHERE r.ended = 0 AND g.state = 'active' AND r.started_at > ? AND r.started_at > ?`,
    last?.at ?? 0, Date.now() - 2 * 86400_000,
  );
}
export type Invite = { id: string; group_id: string; code: string | null; in_person: number; max_uses: number | null; expires_at: number; cancelled: number; created_at: number;
  name: string; /** Null when it was made before this was kept. */ approval: number | null; /** How many people joined with it, as far as this phone knows. */ used: number };
const INVITES = 'SELECT i.*, (SELECT count(*) FROM invite_uses u WHERE u.invite_id = i.id) AS used FROM invites i';
/** The invitations that still work: not cancelled, not expired, and not used up. */
export const getInvites = async (db: SQLiteDatabase, groupId: string) =>
  (await db.getAllAsync<Invite>(`${INVITES} WHERE i.group_id = ? AND i.cancelled = 0 AND i.expires_at > ? ORDER BY i.created_at DESC`, groupId, Date.now()))
    .filter((i) => !i.max_uses || i.used < i.max_uses);
export const getInvite = (db: SQLiteDatabase, id: string) => db.getFirstAsync<Invite>(`${INVITES} WHERE i.id = ?`, id);
/** `name` and `status` are null for someone who has left the group since. */
export const getInviteUses = (db: SQLiteDatabase, id: string) =>
  db.getAllAsync<{ user_id: string; name: string | null; status: string | null }>(
    'SELECT u.user_id, m.name, m.status FROM invite_uses u LEFT JOIN members m ON m.group_id = u.group_id AND m.user_id = u.user_id WHERE u.invite_id = ? ORDER BY m.name IS NULL, m.name COLLATE NOCASE', id,
  );
export async function nameInvite(db: SQLiteDatabase, id: string, name: string) {
  await db.runAsync('UPDATE invites SET name = ? WHERE id = ?', name.trim().slice(0, 60), id);
  changed();
}

/** People connected phone to phone, with whether they get this person's check-ins. */
export const getConnections = (db: SQLiteDatabase) =>
  db.getAllAsync<{ id: string; share_status: number; state: string; name: string | null }>(
    `SELECT g.id, g.share_status, g.state, coalesce((SELECT p.name FROM members m JOIN people p ON p.remote_user = m.user_id WHERE m.group_id = g.id LIMIT 1), nullif(g.name, '')) AS name
     FROM groups g WHERE g.kind = 'Connection' AND g.state != 'left' ORDER BY g.created_at`,
  );
/** How many groups and people get this person's check-ins over the internet. */
export const reachable = async (db: SQLiteDatabase) =>
  (await db.getFirstAsync<{ n: number }>(
    `SELECT count(*) AS n FROM groups g WHERE g.share_status = 1 AND g.state IN ('joining', 'pending', 'active')
     AND (g.kind != 'Connection' OR g.state != 'active' OR (SELECT count(*) FROM members m WHERE m.group_id = g.id) > 1)`,
  ))!.n;

/** The larger groups a group is linked to. `larger` is that group on this phone, if this person is in it. */
export async function getLinks(db: SQLiteDatabase, groupId: string) {
  const items = (await getItems(db, groupId, 'link')) as unknown as { id: string; data: { what: string; to: string; totals?: boolean } }[];
  const answers = await getSetting<TotalsAnswers>(db, `totals:${groupId}`, {});
  return Promise.all(items.map(async (i) => ({
    id: i.id, name: String(i.data.what), totals: i.data.totals === true,
    /** Whether this phone may send them. Undefined until this person has answered. */
    mine: answers[String(i.data.to)] as boolean | undefined,
    larger: await db.getFirstAsync<{ id: string; name: string }>("SELECT id, name FROM groups WHERE remote_id = ? AND state = 'active'", String(i.data.to)),
  })));
}
/** News from linked larger groups that nobody has passed on yet, newest first. */
export async function getToPass(db: SQLiteDatabase, groupId: string) {
  const here = await getItems(db, groupId, 'notice');
  const no = (await getSetting<string[]>(db, 'notPassed', [])).filter((k) => k.startsWith(`${groupId}|`)).map((k) => k.slice(groupId.length + 1));
  const from = await Promise.all((await getLinks(db, groupId)).map(async ({ larger }) =>
    (larger ? toPass(await getItems(db, larger.id, 'notice') as never, here, no, Date.now()).map((x) => ({ ...x, from: larger.name, larger: larger.id })) : [])));
  return from.flat().sort((a, b) => b.post.posted - a.post.posted);
}

/** The organizers' room of a group: who is in it, and which organizers are not. Null until it is open on this phone. */
export async function getRoom(db: SQLiteDatabase, groupId: string) {
  const r = await db.getFirstAsync<{ id: string }>('SELECT id FROM groups WHERE room_of = ?', groupId);
  if (!r) return null;
  // In the room means able to read it: a phone in the room has vouched for them. The server's list alone does not count.
  const people = await db.getAllAsync<{ user_id: string; name: string; me: number; inside: number; opened: number; waiting: number; error: string | null }>(
    `SELECT m.user_id, m.name, m.user_id = ?1 AS me, m.user_id = ?1 OR v.user_id IS NOT NULL AS inside, coalesce(x.name_at, 0) > 0 AS opened,
       o.id IS NOT NULL AND o.error IS NULL AS waiting, o.error
     FROM members m LEFT JOIN vouches v ON v.group_id = ?2 AND v.user_id = m.user_id
       LEFT JOIN members x ON x.group_id = ?2 AND x.user_id = m.user_id
       LEFT JOIN ops o ON o.id = (SELECT max(id) FROM ops WHERE group_id = ?2 AND kind = 'letin' AND json_extract(body, '$.user') = m.user_id)
     WHERE m.group_id = ?3 AND m.role = 'organizer' AND m.status = 'active' ORDER BY me DESC, m.name COLLATE NOCASE`,
    await getSetting(db, 'userId', ''), r.id, groupId,
  );
  // Someone has made a new key for the room whom nobody in it has let in, as far as this phone knows.
  const asks = await getSetting<string | null>(db, `asks:${r.id}`, null);
  return { id: r.id, people, asks: people.find((p) => p.user_id === asks && !p.inside) ?? null };
}

/** Where stepping down has got to: waiting for a connection, or refused. */
export const getStepDown = (db: SQLiteDatabase, groupId: string) =>
  db.getFirstAsync<{ error: string | null }>("SELECT error FROM ops WHERE group_id = ? AND kind = 'stepdown' ORDER BY id DESC LIMIT 1", groupId);

/** People this organizer said yes to, whose yes has not reached the server yet. */
export const getApproving = async (db: SQLiteDatabase, groupId: string) =>
  (await db.getAllAsync<{ user: string }>("SELECT json_extract(body, '$.user') AS user FROM ops WHERE group_id = ? AND kind = 'approve' AND error IS NULL", groupId)).map((r) => r.user);

/** What this phone wrote for a group and has not sent yet, by id. */
export async function getUnsent(db: SQLiteDatabase, groupId: string): Promise<string[]> {
  return (await db.getAllAsync<{ id: string }>(
    "SELECT i.id FROM items i LEFT JOIN published p ON p.group_id = i.group_id AND p.key = 'item|' || i.id WHERE i.group_id = ? AND i.by = '' AND i.removed = 0 AND coalesce(p.at, 0) < i.at", groupId,
  )).map((r) => r.id);
}

/** Something a group keeps together, or (with an empty group) kept only on this phone. An empty owner is this person. */
export type Item = {
  id: string; group_id: string; kind: string; owner: string; at: number;
  data: { what: string; detail?: string; type?: string; lat?: number; lon?: number; far?: boolean; unfit?: string[]; expires?: number | null; when?: number; agenda?: string; photo?: boolean; to?: string; a?: string; b?: string; done?: boolean; ack?: boolean; of?: number; say?: string; repair?: Repair } & SetupData & Partial<DrillData>;
};
export async function getItems(db: SQLiteDatabase, groupId: string, kind?: string): Promise<Item[]> {
  const rows = await db.getAllAsync<Omit<Item, 'data'> & { data: string }>(
    'SELECT * FROM items WHERE group_id = ? AND removed = 0 AND kind = coalesce(?, kind) ORDER BY at DESC', groupId, kind ?? null,
  );
  return rows.map((r) => ({ ...r, data: JSON.parse(r.data) as Item['data'] }));
}

export async function getItem(db: SQLiteDatabase, id: string): Promise<Item | null> {
  const r = await db.getFirstAsync<Omit<Item, 'data'> & { data: string }>('SELECT * FROM items WHERE id = ? AND removed = 0', id);
  return r && { ...r, data: JSON.parse(r.data) as Item['data'] };
}

/** The same kinds of thing from every group this person is in now, newest first, with the group's name. */
export async function getShared(db: SQLiteDatabase, ...kinds: string[]): Promise<(Item & { group: string; role: string })[]> {
  const rows = await db.getAllAsync<Omit<Item, 'data'> & { data: string; group: string; role: string }>(
    `SELECT i.*, ${NAMED} AS "group", g.role FROM items i JOIN groups g ON g.id = i.group_id
     WHERE g.state = 'active' AND i.removed = 0 AND i.kind IN (${kinds.map(() => '?').join(', ')}) ORDER BY i.at DESC`, ...kinds,
  );
  return rows.map((r) => ({ ...r, data: JSON.parse(r.data) as Item['data'] }));
}

/** With the group it is in, and who it belongs to when that is someone else. */
export type RepairItem = Item & { group?: string; by?: string; repair: Repair };
/** Everything flagged as needing repair, on this phone and in the groups this person is in now. */
export async function getRepairs(db: SQLiteDatabase): Promise<{ list: RepairItem[]; uid: string }> {
  const rows = await db.getAllAsync<Omit<Item, 'data'> & { data: string; group: string | null; by_name: string | null }>(
    `SELECT i.id, i.group_id, i.kind, i.owner, i.at, i.data, ${NAMED} AS "group", m.name AS by_name FROM items i
     LEFT JOIN groups g ON g.id = i.group_id LEFT JOIN members m ON m.group_id = i.group_id AND m.user_id = i.owner
     WHERE (i.group_id = '' OR g.state = 'active') AND i.removed = 0 AND i.kind IN (${REPAIR_KINDS.map(() => '?').join(', ')})`, ...REPAIR_KINDS,
  );
  const items = rows.map(({ by_name, group, ...r }) => ({ ...r, group: group ?? undefined, by: by_name ?? undefined, data: JSON.parse(r.data) as Item['data'] }));
  return { list: repairs(items), uid: await getSetting(db, 'userId', '') };
}

/** Saved places: one group's, or all of them with this person's own. A group counts from the start, before anyone is invited. */
export async function getPlaces(db: SQLiteDatabase, groupId?: string): Promise<(Item & { group?: string; type?: string })[]> {
  const rows = await db.getAllAsync<Omit<Item, 'data'> & { data: string; group: string | null; type: string | null }>(
    `SELECT i.*, g.name AS "group", ${TYPE} AS type FROM items i LEFT JOIN groups g ON g.id = i.group_id
     WHERE i.kind = 'place' AND i.removed = 0 AND (i.group_id = '' OR g.state IN ('local', 'active')) AND i.group_id = coalesce(?, i.group_id)
     ORDER BY i.group_id = '', i.at DESC`, groupId ?? null,
  );
  return rows.map((r) => ({ ...r, group: r.group ?? undefined, type: r.type ?? undefined, data: JSON.parse(r.data) as Item['data'] }));
}

/** Everything needed to say where a group is with its setup and its to-do list. */
export type GroupWork = { uid: string; rows: SetupRows; facts: Facts; replies: TaskReply[]; tasks: Item[]; /** Posts that ask for help. */ asks: Item[]; names: Record<string, string>;
  /** This person's own replies, by what they answer, so they can be taken back. */
  replyIds: Record<string, { offer: string[]; done: string[] }>;
};
export const NO_WORK: GroupWork = { uid: '', rows: {}, facts: { members: 0, organizers: 0, meetings: 0, met: 0, meetingPlaces: 0, places: 0, skills: 0, dated: 0, drills: 0, offers: 0, matches: 0, asked: 0 }, replies: [], tasks: [], asks: [], names: {}, replyIds: {} };
export async function getWork(db: SQLiteDatabase, groupId: string): Promise<GroupWork> {
  const now = Date.now();
  const rows = await db.getAllAsync<{ key: string; data: string }>('SELECT key, data FROM setup WHERE group_id = ?', groupId);
  const members = await db.getAllAsync<{ user_id: string; name: string; role: string }>("SELECT user_id, name, role FROM members WHERE group_id = ? AND status = 'active'", groupId);
  const items = await getItems(db, groupId);
  const of = (kind: string) => items.filter((i) => i.kind === kind);
  // “Got it” and words under a post answer the post, not a task.
  const answers = of('reply').filter((r) => answersTask(r.data));
  const meetings = of('meeting').map(meetingOf).filter((m) => !m.off);
  const replyIds: GroupWork['replyIds'] = {};
  for (const r of answers) if (!r.owner && r.data.to) (replyIds[r.data.to] ??= { offer: [], done: [] })[r.data.done ? 'done' : 'offer'].push(r.id);
  const own = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM drills WHERE group_id = ? AND ended_at > ?', groupId, now - 365 * 86400_000);
  const asked = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM rollcalls WHERE group_id = ? AND started_at > ?', groupId, now - 365 * 86400_000);
  return {
    uid: await getSetting(db, 'userId', ''),
    rows: Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.data) as SetupData])),
    facts: {
      members: members.length,
      organizers: members.filter((m) => m.role === 'organizer').length,
      meetings: meetings.length, met: meetings.filter((m) => (m.at ?? Infinity) < now).length,
      places: of('place').filter((i) => i.data.type !== 'hazard' && !everyday(i.data.type)).length,
      meetingPlaces: of('place').filter((i) => i.data.type === 'meet').length,
      skills: of('skill').length, dated: of('pantry').filter((i) => !!i.data.expires).length,
      drills: of('drill').filter((i) => i.data.ended && (i.data.started ?? 0) > now - 365 * 86400_000).length + (own?.n ?? 0),
      offers: of('offer').length, matches: of('match').length, asked: asked?.n ?? 0,
    },
    replies: answers.map((i) => ({ to: i.data.to ?? '', owner: i.owner, at: i.at, done: !!i.data.done })),
    tasks: of('task'),
    asks: of('notice').filter((i) => (i.data.type as string) === 'help'),
    replyIds,
    names: Object.fromEntries(members.map((m) => [m.user_id, m.name])),
  };
}

// --- practice drills ---
export async function startDrill(db: SQLiteDatabase, groupId: string | null, scenario: string) {
  const r = await db.runAsync('INSERT INTO drills (group_id, scenario, started_at) VALUES (?, ?, ?)', groupId, scenario, Date.now());
  changed();
  return r.lastInsertRowId;
}
export async function endDrill(db: SQLiteDatabase, id: number, notes: string) {
  await db.runAsync('UPDATE drills SET ended_at = ?, notes = ? WHERE id = ?', Date.now(), notes, id);
  changed();
}
