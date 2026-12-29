// The on-device tables, with versioned migrations. No React here, so the tests
// can run the same schema in Node.

/** The part of expo-sqlite's SQLiteDatabase that the engine needs. */
export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, ...args: (string | number | null)[]): Promise<{ lastInsertRowId: number; changes: number }>;
  getFirstAsync<T>(sql: string, ...args: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, ...args: (string | number | null)[]): Promise<T[]>;
}

const VERSION = 20;

export async function migrate(db: Db) {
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
  if (v < 5) await db.execAsync(`
    ALTER TABLE people ADD COLUMN key_contact INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE people ADD COLUMN remote_user TEXT;
    ALTER TABLE answers ADD COLUMN at INTEGER NOT NULL DEFAULT 1;
    ALTER TABLE answers ADD COLUMN by TEXT NOT NULL DEFAULT '';
    ALTER TABLE outbox ADD COLUMN delivered TEXT NOT NULL DEFAULT '[]';
    ALTER TABLE outbox ADD COLUMN done INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE outbox ADD COLUMN uid TEXT;
    UPDATE outbox SET done = 1 WHERE sent_at IS NOT NULL;
    ALTER TABLE groups ADD COLUMN state TEXT NOT NULL DEFAULT 'local';
    ALTER TABLE groups ADD COLUMN role TEXT NOT NULL DEFAULT 'organizer';
    ALTER TABLE groups ADD COLUMN epoch INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE groups ADD COLUMN broadcast INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE groups ADD COLUMN household INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE groups ADD COLUMN purpose TEXT NOT NULL DEFAULT '';
    ALTER TABLE groups ADD COLUMN cursor INTEGER NOT NULL DEFAULT 0;
    -- Groups shared by the earlier, unencrypted version start again as groups on this phone; the owner can invite again.
    UPDATE groups SET remote_id = NULL, invite_code = NULL;
    UPDATE groups SET broadcast = 1 WHERE kind = 'City or region';
    CREATE TABLE group_keys (remote_id TEXT NOT NULL, epoch INTEGER NOT NULL, key TEXT NOT NULL, PRIMARY KEY (remote_id, epoch));
    CREATE TABLE peers (user_id TEXT PRIMARY KEY, sign_pub TEXT NOT NULL, box_pub TEXT NOT NULL, verified INTEGER NOT NULL DEFAULT 0,
      new_sign TEXT, new_box TEXT, blocked INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE members (group_id TEXT NOT NULL, user_id TEXT NOT NULL, role TEXT NOT NULL, status TEXT NOT NULL, name TEXT NOT NULL DEFAULT '',
      name_at INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (group_id, user_id));
    CREATE TABLE checkins (group_id TEXT NOT NULL, user_id TEXT NOT NULL, status TEXT NOT NULL, message TEXT NOT NULL DEFAULT '',
      at INTEGER NOT NULL, PRIMARY KEY (group_id, user_id));
    CREATE TABLE rollcalls (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, by TEXT NOT NULL, started_at INTEGER NOT NULL, ended INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL);
    CREATE TABLE assigns (rollcall TEXT NOT NULL, target TEXT NOT NULL, helper TEXT NOT NULL, at INTEGER NOT NULL, by TEXT NOT NULL, PRIMARY KEY (rollcall, target));
    CREATE TABLE paper (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', buddy TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '', removed INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, by TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'unknown', status_at INTEGER NOT NULL DEFAULT 0, status_by TEXT NOT NULL DEFAULT '');
    CREATE TABLE invites (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, secret TEXT NOT NULL, code TEXT, in_person INTEGER NOT NULL DEFAULT 0,
      max_uses INTEGER, expires_at INTEGER NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE TABLE ops (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, group_id TEXT NOT NULL, body TEXT NOT NULL DEFAULT '{}',
      next_at INTEGER NOT NULL DEFAULT 0, error TEXT);
    CREATE TABLE published (group_id TEXT NOT NULL, key TEXT NOT NULL, epoch INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (group_id, key));
  `);
  if (v < 6) await db.execAsync(`
    -- Older versions turned this on by default, although nothing was ever sent. Sharing a location is always a choice.
    -- 0: off, 1: roughly (about a kilometre), 2: exactly.
    UPDATE groups SET share_location = 0;
    -- Things a group keeps together (skills, pantry, meetings...). An empty group_id means only on this phone.
    CREATE TABLE items (id TEXT PRIMARY KEY, group_id TEXT NOT NULL, kind TEXT NOT NULL, data TEXT NOT NULL, owner TEXT NOT NULL DEFAULT '',
      removed INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, by TEXT NOT NULL DEFAULT '');
    CREATE INDEX items_group ON items (group_id, kind);
    -- "If I have not checked in by..." from other people.
    CREATE TABLE timers (group_id TEXT NOT NULL, user_id TEXT NOT NULL, due INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0,
      at INTEGER NOT NULL, PRIMARY KEY (group_id, user_id));
    -- Whose phones have this person's current timer, so they know who would be told.
    CREATE TABLE timer_seen (group_id TEXT NOT NULL, user_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (group_id, user_id));
    CREATE TABLE locations (group_id TEXT NOT NULL, user_id TEXT NOT NULL, lat REAL, lon REAL, exact INTEGER NOT NULL DEFAULT 0,
      at INTEGER NOT NULL, PRIMARY KEY (group_id, user_id));
    -- Photos of documents and belongings, inside the encrypted database.
    CREATE TABLE files (id TEXT PRIMARY KEY, type TEXT NOT NULL, data TEXT NOT NULL);
  `);
  if (v < 7) await db.execAsync(`
    -- Members this phone will hand the group key to, with the keys it saw for them. The server's member list alone is
    -- not enough: someone must show they hold the key (a signed message), or a member must vouch for them.
    -- mine = 1 when this phone checked them itself (the invitation it made), so it tells the rest of the group.
    CREATE TABLE vouches (group_id TEXT NOT NULL, user_id TEXT NOT NULL, sign_pub TEXT NOT NULL, box_pub TEXT NOT NULL,
      mine INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (group_id, user_id));
    -- Read every group again, so members who already wrote are recognised.
    UPDATE groups SET cursor = 0;
  `);
  if (v < 8) await db.execAsync(`
    -- Sealed envelopes this phone passes on to other phones nearby (docs/phone-to-phone.md). Opaque unless it is in the group.
    -- prio: 1 for check-ins and calls for help. uploaded: the server has it, so there is no need to hand it in.
    CREATE TABLE relay (digest TEXT PRIMARY KEY, group_id TEXT NOT NULL, sender TEXT NOT NULL, id TEXT NOT NULL, epoch INTEGER NOT NULL,
      body TEXT NOT NULL, expires_at INTEGER, at INTEGER NOT NULL, prio INTEGER NOT NULL DEFAULT 0, mine INTEGER NOT NULL DEFAULT 0,
      uploaded INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX relay_at ON relay (at);
  `);
  if (v < 9) await db.execAsync(`
    -- A group's guided setup: one row per task ("team.ask"), so two organizers working offline merge task by task.
    CREATE TABLE setup (group_id TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL, by TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (group_id, key));
    -- Read every group again: the last version skipped setup and tasks sent by phones that updated first.
    UPDATE groups SET cursor = 0;
  `);
  if (v < 12) await db.execAsync(`
    -- The last message someone wrote while they were an organizer, so it still counts after they step down.
    ALTER TABLE members ADD COLUMN organizer_until INTEGER NOT NULL DEFAULT 0;
    -- Read every group again: the last version skipped suggested posts, answers to questions, and what comes out of a meeting.
    UPDATE groups SET cursor = 0;
  `);
  if (v < 13) await db.execAsync(`
    -- The organizers' room of a group is a group of its own, with its own key. This is the id of the group it belongs to.
    ALTER TABLE groups ADD COLUMN room_of TEXT;
    -- Read every group again: the last version skipped what is written in a room.
    UPDATE groups SET cursor = 0;
  `);
  // Read every group again: version 13 skipped links between groups and the totals they send, and version 14 skipped pets.
  if (v < 15) await db.execAsync('UPDATE groups SET cursor = 0');
  if (v < 16) await db.execAsync(`
    -- Trip details that came with someone's timed check-in, as JSON.
    ALTER TABLE timers ADD COLUMN trip TEXT NOT NULL DEFAULT '';
    -- Read every group again: the last version skipped rescue sheets and trip details.
    UPDATE groups SET cursor = 0;
  `);
  if (v < 17) await db.execAsync(`
    -- What a home or group changed in its starter plans: one row per job or role, so people working offline merge one by one.
    -- An empty group is this phone's own home, which is never sent.
    CREATE TABLE plans (group_id TEXT NOT NULL, plan TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL, by TEXT NOT NULL DEFAULT '',
      PRIMARY KEY (group_id, plan, key));
    -- Read every group again: the last version skipped changes to plans.
    UPDATE groups SET cursor = 0;
  `);
  if (v < 18) await db.execAsync(`
    -- What the person who made an invitation calls it, and whether they confirm who joins with it. Null: made before this was kept.
    -- The name never leaves this phone.
    ALTER TABLE invites ADD COLUMN name TEXT NOT NULL DEFAULT '';
    ALTER TABLE invites ADD COLUMN approval INTEGER;
    -- Who joined with which of this phone's invitations. An empty invitation: checked, and it was none that this phone still has.
    CREATE TABLE invite_uses (group_id TEXT NOT NULL, user_id TEXT NOT NULL, invite_id TEXT NOT NULL, PRIMARY KEY (group_id, user_id, invite_id));
  `);
  // Read every group again: the last version skipped the photo of a group.
  if (v < 19) await db.execAsync('UPDATE groups SET cursor = 0');
  if (v < 20) await db.execAsync(`
    -- The group member this phone's owner says this person is. Only used to show groups: unlike remote_user, it is not a connection.
    ALTER TABLE people ADD COLUMN member_user TEXT;
  `);
  await db.execAsync(`PRAGMA user_version = ${VERSION}`);
}
