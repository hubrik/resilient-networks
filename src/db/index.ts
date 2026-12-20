// On-device database. The phone is the source of truth; sync to a server is
// optional and happens in the background when any connection exists.
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { Circle } from '../content/recover';

export const DB_NAME = 'resilient-networks.db';
const VERSION = 4;

export async function migrate(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const v = row?.user_version ?? 0;
  if (v >= VERSION) return;
  if (v < 1) await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS answers (step TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (step, key));
    CREATE TABLE IF NOT EXISTS people (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', circle TEXT NOT NULL,
      phone TEXT, status TEXT NOT NULL DEFAULT 'unknown', status_at INTEGER, i_check_on INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, body TEXT NOT NULL,
      created_at INTEGER NOT NULL, sent_at INTEGER, via TEXT
    );
    CREATE TABLE IF NOT EXISTS record (
      id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, photos TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  if (v < 2) await db.execAsync(`
    ALTER TABLE people ADD COLUMN no_phone INTEGER NOT NULL DEFAULT 0;
    CREATE TABLE IF NOT EXISTS groups (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, created_at INTEGER NOT NULL,
      share_status INTEGER NOT NULL DEFAULT 1, share_location INTEGER NOT NULL DEFAULT 0, share_needs INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS group_members (group_id TEXT NOT NULL, person_id TEXT NOT NULL, PRIMARY KEY (group_id, person_id));
    CREATE TABLE IF NOT EXISTS drills (
      id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT, scenario TEXT NOT NULL,
      started_at INTEGER NOT NULL, ended_at INTEGER, notes TEXT NOT NULL DEFAULT ''
    );
  `);
  if (v < 3) await db.execAsync(`
    ALTER TABLE groups ADD COLUMN remote_id TEXT;
    ALTER TABLE groups ADD COLUMN invite_code TEXT;
  `);
  if (v < 4) await db.execAsync(`
    CREATE TABLE IF NOT EXISTS region_packs (id TEXT PRIMARY KEY, version INTEGER NOT NULL, body TEXT NOT NULL, saved_at INTEGER NOT NULL);
  `);
  await db.execAsync(`PRAGMA user_version = ${VERSION}`);
}

// --- tiny change bus so screens refresh after writes ---
const listeners = new Set<() => void>();
export const changed = () => listeners.forEach((l) => l());

export function useQuery<T>(fn: (db: SQLiteDatabase) => Promise<T>, initial: T): T {
  const db = useSQLiteContext();
  const [data, setData] = useState<T>(initial);
  const load = useCallback(() => {
    fn(db).then(setData).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db]);
  useEffect(() => {
    load();
    listeners.add(load);
    return () => {
      listeners.delete(load);
    };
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
  await db.runAsync('INSERT OR REPLACE INTO answers (step, key, value) VALUES (?, ?, ?)', step, key, JSON.stringify(value));
  changed();
}

// --- people ---
export type Status = 'safe' | 'help' | 'unknown';
export type Person = {
  id: string; name: string; role: string; circle: Circle; phone: string | null;
  status: Status; status_at: number | null; i_check_on: number; no_phone: number;
};
export const getPeople = (db: SQLiteDatabase) => db.getAllAsync<Person>('SELECT * FROM people ORDER BY name');
const newId = (prefix: string) => `${prefix}${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
export async function addPerson(db: SQLiteDatabase, p: Pick<Person, 'name' | 'role' | 'circle'> & { phone?: string; iCheckOn?: boolean; noPhone?: boolean }) {
  await db.runAsync(
    'INSERT INTO people (id, name, role, circle, phone, i_check_on, no_phone) VALUES (?, ?, ?, ?, ?, ?, ?)',
    newId('p'), p.name, p.role, p.circle, p.phone ?? null, p.iCheckOn ? 1 : 0, p.noPhone ? 1 : 0,
  );
  changed();
}
export async function removePerson(db: SQLiteDatabase, id: string) {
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
export const GROUP_KINDS = ['Family', 'Extended family', 'Friends', 'Neighbourhood', 'Community', 'City or region'] as const;
export type Group = {
  id: string; name: string; kind: string; created_at: number;
  share_status: number; share_location: number; share_needs: number; members: number;
  remote_id: string | null; invite_code: string | null;
};
export const getGroups = (db: SQLiteDatabase) =>
  db.getAllAsync<Group>(
    'SELECT g.*, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS members FROM groups g ORDER BY created_at',
  );
export async function getGroup(db: SQLiteDatabase, id: string) {
  const g = await db.getFirstAsync<Group>(
    'SELECT g.*, (SELECT COUNT(*) FROM group_members m WHERE m.group_id = g.id) AS members FROM groups g WHERE id = ?', id,
  );
  const members = await db.getAllAsync<Person>(
    'SELECT p.* FROM people p JOIN group_members m ON m.person_id = p.id WHERE m.group_id = ? ORDER BY p.name', id,
  );
  return { group: g, members };
}
export async function addGroup(db: SQLiteDatabase, name: string, kind: string) {
  const id = newId('g');
  // Wider groups share less by default.
  const wide = kind === 'Community' || kind === 'City or region';
  await db.runAsync(
    'INSERT INTO groups (id, name, kind, created_at, share_status, share_location, share_needs) VALUES (?, ?, ?, ?, 1, ?, ?)',
    id, name, kind, Date.now(), wide ? 0 : 1, wide ? 0 : 1,
  );
  changed();
  return id;
}
export async function setGroupShare(db: SQLiteDatabase, id: string, field: 'share_status' | 'share_location' | 'share_needs', on: boolean) {
  await db.runAsync(`UPDATE groups SET ${field} = ? WHERE id = ?`, on ? 1 : 0, id);
  changed();
}
export async function toggleMember(db: SQLiteDatabase, groupId: string, personId: string, on: boolean) {
  if (on) await db.runAsync('INSERT OR IGNORE INTO group_members (group_id, person_id) VALUES (?, ?)', groupId, personId);
  else await db.runAsync('DELETE FROM group_members WHERE group_id = ? AND person_id = ?', groupId, personId);
  changed();
}
export async function deleteGroup(db: SQLiteDatabase, id: string) {
  await db.runAsync('DELETE FROM group_members WHERE group_id = ?', id);
  await db.runAsync('DELETE FROM groups WHERE id = ?', id);
  changed();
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
