// "Export my data" and "Move to a new phone". Both are plain copies of the
// on-phone tables; only the move includes keys.
import type { Db } from '../../db/schema.ts';

const TABLES = [
  'answers', 'people', 'groups', 'group_members', 'drills', 'record', 'settings', 'outbox', 'members', 'checkins', 'rollcalls', 'assigns', 'paper',
  'region_packs', 'peers', 'invites', 'published', 'ops', 'group_keys',
  'items', 'timers', 'timer_seen', 'locations', 'files', 'vouches', 'relay', 'setup', 'plans', 'invite_uses',
] as const;
/** Holds keys or invitation secrets, or can be downloaded again. */
const NOT_EXPORTED = new Set(['relay', 'vouches', 'group_keys', 'invites', 'invite_uses', 'ops', 'published', 'region_packs', 'peers', 'files']);
const NOT_MOVED = new Set(['region_packs', 'files', 'relay']);
/** Belongs to one phone. */
const PHONE_SETTINGS = ['pushToken', 'lastSync', 'lastSyncError', 'region_index'];

type Row = Record<string, string | number | null>;
export type Snapshot = { app: 'resilient-networks'; version: number; made: string; tables: Record<string, Row[]> };

async function snapshot(db: Db, skip: Set<string>): Promise<Snapshot> {
  const tables: Record<string, Row[]> = {};
  for (const t of TABLES) if (!skip.has(t)) tables[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t}`);
  tables.settings = tables.settings.filter((r) => !PHONE_SETTINGS.includes(String(r.key)) && !String(r.key).startsWith('groupStatus:'));
  const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  return { app: 'resilient-networks', version: v?.user_version ?? 0, made: new Date().toISOString(), tables };
}

export const exportData = async (db: Db) => JSON.stringify(await snapshot(db, NOT_EXPORTED), null, 2);

/** Personal to someone, only true for a moment, or of use only to the app, so an organizer's copy leaves it out. */
const PERSONAL = ['need', 'offer', 'reply', 'ready', 'drill', 'drillin', 'room', 'pet', 'sheet', 'got', 'face'];
/** What a group keeps together, in an open format. No check-ins, locations or requests for help. */
export async function exportGroup(db: Db, id: string): Promise<string> {
  const g = await db.getFirstAsync<{ name: string; kind: string; purpose: string }>('SELECT name, kind, purpose FROM groups WHERE id = ?', id);
  const me = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'userId'");
  const myName = await db.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE key = 'myName'");
  const uid = me ? (JSON.parse(me.value) as string) : '';
  const members = await db.getAllAsync<{ user_id: string; name: string; role: string }>("SELECT user_id, name, role FROM members WHERE group_id = ? AND status = 'active'", id);
  const mine = (myName ? (JSON.parse(myName.value) as string) : '') || 'Me';
  const nameOf = (u: string) => (!u || u === uid ? mine : members.find((m) => m.user_id === u)?.name || 'Former member');
  const items = await db.getAllAsync<{ kind: string; data: string; owner: string; at: number }>('SELECT kind, data, owner, at FROM items WHERE group_id = ? AND removed = 0 ORDER BY kind, at', id);
  const paper = await db.getAllAsync<{ name: string; phone: string; buddy: string }>('SELECT name, phone, buddy FROM paper WHERE group_id = ? AND removed = 0 ORDER BY name', id);
  const setup = await db.getAllAsync<{ key: string; data: string }>('SELECT key, data FROM setup WHERE group_id = ? ORDER BY key', id);
  const plans = await db.getAllAsync<{ plan: string; key: string; data: string }>('SELECT plan, key, data FROM plans WHERE group_id = ? ORDER BY plan, key', id);
  const named = (d: Record<string, unknown>) => ({ ...d, ...(typeof d.who === 'string' ? { who: nameOf(d.who) } : {}), ...(typeof d.by === 'string' ? { by: nameOf(d.by) } : {}) });
  return JSON.stringify({
    app: 'resilient-networks', type: 'group', made: new Date().toISOString(), group: g,
    members: members.map((m) => ({ name: nameOf(m.user_id), role: m.role })),
    without_smartphone: paper,
    setup: setup.map((s) => ({ task: s.key, ...named(JSON.parse(s.data) as Record<string, unknown>) })),
    plans: plans.map((p) => ({ plan: p.plan, part: p.key, ...(JSON.parse(p.data) as Record<string, unknown>) })),
    shared: items.filter((i) => !PERSONAL.includes(i.kind)).map((i) => ({ kind: i.kind, by: nameOf(i.owner), at: new Date(i.at).toISOString(), ...named(JSON.parse(i.data) as Record<string, unknown>) })),
  }, null, 2);
}

export type Move = { identity: string; refresh: string | null; data: Snapshot };
export async function packMove(db: Db, identity: string, refresh: string | null): Promise<string> {
  const data = await snapshot(db, NOT_MOVED);
  // Photos are files on the old phone and do not fit in a QR code.
  data.tables.record = data.tables.record.map((r) => ({ ...r, photos: '[]' }));
  data.tables.items = data.tables.items.filter((r) => r.kind !== 'doc' && r.kind !== 'home');
  // Other people's pets, rescue sheets and photos of groups are large, which would make the moving code very long. The new phone reads those groups again instead.
  const uid = JSON.parse(String(data.tables.settings.find((r) => r.key === 'userId')?.value ?? '""')) as string;
  const again = new Set<unknown>();
  data.tables.items = data.tables.items.filter((r) => {
    const theirs = ['pet', 'sheet', 'face'].includes(String(r.kind)) && !!r.group_id && !!r.owner && r.owner !== uid;
    if (theirs) again.add(r.group_id);
    return !theirs;
  });
  data.tables.groups = data.tables.groups.map((g) => (again.has(g.id) ? { ...g, cursor: 0 } : g));
  return JSON.stringify({ identity, refresh, data } satisfies Move);
}

export async function eraseAll(db: Db) {
  for (const t of TABLES) await db.runAsync(`DELETE FROM ${t}`);
}

/** Replaces everything on this phone with what came from the old one. */
export async function restoreMove(db: Db, m: Move) {
  const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if (m.data?.app !== 'resilient-networks') throw new Error('That is not a Resilient Networks phone transfer.');
  if (m.data.version !== v?.user_version) throw new Error('Update the app on both phones, then try again.');
  await db.execAsync('BEGIN');
  try {
    await eraseAll(db);
    for (const t of TABLES) {
      const cols = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name);
      for (const row of m.data.tables[t] ?? []) {
        const use = cols.filter((c) => c in row); // names come from our own schema, never from the other phone
        await db.runAsync(`INSERT INTO ${t} (${use.join(', ')}) VALUES (${use.map(() => '?').join(', ')})`, ...use.map((c) => row[c]));
      }
    }
    await db.execAsync('COMMIT');
  } catch (e) {
    await db.execAsync('ROLLBACK');
    throw e;
  }
}
