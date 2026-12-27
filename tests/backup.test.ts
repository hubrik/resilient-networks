import assert from 'node:assert/strict';
import test from 'node:test';
import { migrate } from '../src/db/schema.ts';
import { exportData, packMove, restoreMove, type Move } from '../src/lib/core/backup.ts';
import { bytesToUtf8, fromB64, toB64 } from '../src/lib/core/crypto.ts';
import { FrameReader, toFrames } from '../src/lib/core/frames.ts';
import { nodeDb, phone } from './helpers.ts';

test('everything moves to a new phone by QR frames, keys included', async () => {
  const a = await phone('Ana');
  await a.group('Heddlestone');
  await a.engine.invite('g-Heddlestone', { code: true });
  await a.engine.savePaper('g-Heddlestone', { name: 'Mr. Lee', phone: '1', buddy: '', note: 'needs a ramp' });
  await a.db.runAsync("INSERT INTO record (text, photos, created_at) VALUES ('Smoke in kitchen', '[\"file://x\"]', 1)");
  const packed = await packMove(a.db, toB64(a.me.entropy), 'refresh-token');
  const r = new FrameReader();
  let out: string | null = null;
  for (const f of toFrames(toB64(new TextEncoder().encode(packed)))) out = r.add(f) ?? out;
  const m = JSON.parse(bytesToUtf8(fromB64(out!))) as Move;
  const b = nodeDb();
  await migrate(b);
  await b.runAsync("INSERT INTO people (id, name, circle) VALUES ('old', 'Replaced', 'family')");
  await restoreMove(b, m);
  assert.equal(m.identity, toB64(a.me.entropy));
  for (const t of ['groups', 'group_keys', 'paper', 'invites', 'invite_uses', 'ops', 'people']) assert.deepEqual(b.raw.prepare(`SELECT * FROM ${t}`).all(), a.db.raw.prepare(`SELECT * FROM ${t}`).all(), t);
  assert.equal((await b.getFirstAsync<any>('SELECT photos FROM record')).photos, '[]');
});

test('a bad transfer changes nothing', async () => {
  const b = nodeDb();
  await migrate(b);
  await b.runAsync("INSERT INTO people (id, name, circle) VALUES ('1', 'Kept', 'family')");
  const base = JSON.parse(await packMove(b, 'x', null)) as Move;
  await assert.rejects(restoreMove(b, { ...base, data: { ...base.data, version: 99 } }), /Update the app/);
  await assert.rejects(restoreMove(b, { ...base, data: { ...base.data, tables: { people: [{ id: null as any, name: null }] } } }));
  assert.equal((await b.getFirstAsync<any>('SELECT name FROM people')).name, 'Kept');
});

test('an export is readable and contains no keys or invitation secrets', async () => {
  const a = await phone('Ana');
  await a.group('Heddlestone');
  await a.engine.invite('g-Heddlestone', { code: true });
  const out = await exportData(a.db);
  assert.ok(out.includes('Heddlestone'));
  assert.ok(!out.includes((await a.one('SELECT key FROM group_keys')).key));
  assert.ok(!out.includes((await a.one('SELECT secret FROM invites')).secret));
});

test('a phone on the previous version keeps its data', async () => {
  const db = nodeDb();
  // The schema as version 4 left it.
  db.raw.exec(`
    CREATE TABLE answers (step TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (step, key));
    CREATE TABLE people (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', circle TEXT NOT NULL, phone TEXT,
      status TEXT NOT NULL DEFAULT 'unknown', status_at INTEGER, i_check_on INTEGER NOT NULL DEFAULT 0, no_phone INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, sent_at INTEGER, via TEXT);
    CREATE TABLE record (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, photos TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE groups (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, created_at INTEGER NOT NULL, share_status INTEGER NOT NULL DEFAULT 1,
      share_location INTEGER NOT NULL DEFAULT 0, share_needs INTEGER NOT NULL DEFAULT 0, remote_id TEXT, invite_code TEXT);
    CREATE TABLE group_members (group_id TEXT NOT NULL, person_id TEXT NOT NULL, PRIMARY KEY (group_id, person_id));
    CREATE TABLE drills (id INTEGER PRIMARY KEY AUTOINCREMENT, group_id TEXT, scenario TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER, notes TEXT NOT NULL DEFAULT '');
    CREATE TABLE region_packs (id TEXT PRIMARY KEY, version INTEGER NOT NULL, body TEXT NOT NULL, saved_at INTEGER NOT NULL);
    INSERT INTO answers VALUES ('plan', 'meet', '"tree"');
    INSERT INTO groups (id, name, kind, created_at, remote_id, invite_code) VALUES ('g1', 'Old', 'Family', 1, 'r1', 'ABC123'), ('g2', 'Local', 'Family', 1, NULL, NULL);
    PRAGMA user_version = 4;`);
  await migrate(db);
  await migrate(db);
  assert.equal((await db.getFirstAsync<any>('SELECT value FROM answers')).value, '"tree"');
  assert.deepEqual((await db.getAllAsync<any>('SELECT state FROM groups ORDER BY id')).map((r) => r.state), ['local', 'local']);
});
