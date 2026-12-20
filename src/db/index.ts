// On-device database. The phone is the source of truth; sync to a server is
// optional and happens in the background when any connection exists.
import type { SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import type { Circle } from '../content/recover';

export const DB_NAME = 'kootenay-ready.db';
const VERSION = 1;

export async function migrate(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const v = row?.user_version ?? 0;
  if (v >= VERSION) return;
  await db.execAsync(`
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
    PRAGMA user_version = ${VERSION};
  `);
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
  status: Status; status_at: number | null; i_check_on: number;
};
export const getPeople = (db: SQLiteDatabase) => db.getAllAsync<Person>('SELECT * FROM people ORDER BY name');
export async function addPerson(db: SQLiteDatabase, p: Pick<Person, 'name' | 'role' | 'circle'> & { phone?: string; iCheckOn?: boolean }) {
  const id = `p${Date.now()}${Math.random().toString(36).slice(2, 6)}`;
  await db.runAsync(
    'INSERT INTO people (id, name, role, circle, phone, i_check_on) VALUES (?, ?, ?, ?, ?, ?)',
    id, p.name, p.role, p.circle, p.phone ?? null, p.iCheckOn ? 1 : 0,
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
