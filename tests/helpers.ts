import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createClient } from '@supabase/supabase-js';
import { migrate, type Db } from '../src/db/schema.ts';
import { newIdentity, setRandom, type Identity } from '../src/lib/core/crypto.ts';
import { createEngine } from '../src/lib/core/engine.ts';

setRandom((n) => new Uint8Array(randomBytes(n)));

export function nodeDb(): Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
    execAsync: async (sql) => void raw.exec(sql),
    runAsync: async (sql, ...a) => {
      const r = raw.prepare(sql).run(...a);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getFirstAsync: async (sql, ...a) => (raw.prepare(sql).get(...a) as any) ?? null,
    getAllAsync: async (sql, ...a) => raw.prepare(sql).all(...a) as any,
  };
}

export const URL_ = process.env.TEST_SUPABASE_URL ?? '';
export const KEY = process.env.TEST_SUPABASE_KEY ?? '';
// Never run against a hosted project.
export const haveServer = /^http:\/\/(127\.0\.0\.1|localhost):/.test(URL_) && !!KEY;

export const client = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

/** A simulated phone: its own database, identity, clock and network switch. */
export async function phone(name: string, opts: { me?: Identity; sb?: ReturnType<typeof client> } = {}) {
  const db = nodeDb();
  await migrate(db);
  const sb = opts.sb ?? (haveServer ? client() : (null as unknown as ReturnType<typeof client>));
  const net = { on: true };
  const clock = { skew: 0 };
  const me = opts.me ?? newIdentity();
  const engine = createEngine({ db, sb, me, online: () => net.on, now: () => Date.now() + clock.skew });
  const set = (k: string, v: unknown) => db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', k, JSON.stringify(v));
  await set('myName', name);
  const all = <T = any>(sql: string, ...a: (string | number)[]) => db.getAllAsync<T>(sql, ...a);
  const one = <T = any>(sql: string, ...a: (string | number)[]) => db.getFirstAsync<T>(sql, ...a);
  return {
    name, db, sb, net, clock, me, engine, all, one, set,
    uid: async () => JSON.parse((await one("SELECT value FROM settings WHERE key = 'userId'"))!.value) as string,
    group: async (n: string, kind = 'Neighbourhood') => {
      const id = `g-${n}`;
      await db.runAsync('INSERT INTO groups (id, name, kind, created_at, broadcast) VALUES (?, ?, ?, ?, ?)', id, n, kind, Date.now(), kind === 'City or region' ? 1 : 0);
      return id;
    },
    say: (kind: 'checkin' | 'help' | 'auto', body: string, at = Date.now()) =>
      db.runAsync('INSERT INTO outbox (kind, body, created_at) VALUES (?, ?, ?)', kind, body, at),
    sync: async () => {
      const ok = await engine.sync();
      if (!ok && net.on) throw new Error(`${name}: ${(await one("SELECT value FROM settings WHERE key = 'lastSyncError'"))?.value}`);
    },
  };
}
export type Phone = Awaited<ReturnType<typeof phone>>;
