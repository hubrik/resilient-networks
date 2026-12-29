// After two phones connect: who it was, and whether they were in My people already.
import type { SQLiteDatabase } from 'expo-sqlite';
import { CONNECTION } from '../lib/core/invite.ts';

type Reads = Pick<SQLiteDatabase, 'getFirstAsync' | 'getAllAsync'>;
type Writes = Pick<SQLiteDatabase, 'getFirstAsync' | 'runAsync'>;

/** The person who used this phone's code to connect, once this phone has heard of it. */
export const whoJoined = async (db: Reads, invite: string) =>
  (await db.getFirstAsync<{ id: string }>(
    'SELECT p.id FROM invites i JOIN members m ON m.group_id = i.group_id JOIN people p ON p.remote_user = m.user_id WHERE i.id = ?', invite,
  ))?.id ?? null;

/** False while a scanned code still waits for one of the phones to go online. */
export const isFinished = async (db: Reads, person: string) =>
  !!(await db.getFirstAsync(
    `SELECT 1 FROM people p JOIN members m ON m.user_id = p.remote_user JOIN groups g ON g.id = m.group_id
     WHERE p.id = ? AND g.kind = ? AND g.state = 'active'`, person, CONNECTION,
  ));

export type Entry = { id: string; name: string; phone: string | null };
/**
 * People added by hand who could be this connected person. Empty once their entry has details of its own.
 * All of them, never a guess by name: only the person holding the phone knows who is beside them.
 */
export const couldBe = (db: Reads, person: string) =>
  db.getAllAsync<Entry>(
    `SELECT id, name, phone FROM people WHERE remote_user IS NULL AND circle != 'resources'
     AND EXISTS (SELECT 1 FROM people WHERE id = ? AND remote_user IS NOT NULL AND role = '' AND coalesce(phone, '') = '')
     ORDER BY name COLLATE NOCASE`, person,
  );

/** Makes one entry of two: the one added by hand stays, and takes over the connection. False if either has changed meanwhile. */
export async function joinEntries(db: Writes, connected: string, byHand: string): Promise<boolean> {
  const c = await db.getFirstAsync<{ remote_user: string | null }>('SELECT remote_user FROM people WHERE id = ?', connected);
  if (!c?.remote_user) return false;
  const kept = await db.runAsync(
    `UPDATE people SET remote_user = c.remote_user, member_user = NULL, no_phone = 0, i_check_on = max(people.i_check_on, c.i_check_on), key_contact = max(people.key_contact, c.key_contact),
       status = CASE WHEN coalesce(c.status_at, 0) > coalesce(people.status_at, 0) THEN c.status ELSE people.status END,
       status_at = CASE WHEN coalesce(c.status_at, 0) > coalesce(people.status_at, 0) THEN c.status_at ELSE people.status_at END
     FROM (SELECT * FROM people WHERE id = ?) AS c WHERE people.id = ? AND people.remote_user IS NULL`, connected, byHand,
  );
  if (!kept.changes) return false;
  // Their photo and groups on this phone move too, unless the kept entry has its own.
  await db.runAsync('UPDATE OR IGNORE files SET id = ? WHERE id = ?', `person:${byHand}`, `person:${connected}`);
  await db.runAsync('DELETE FROM files WHERE id = ?', `person:${connected}`);
  await db.runAsync('UPDATE OR IGNORE group_members SET person_id = ? WHERE person_id = ?', byHand, connected);
  await db.runAsync('DELETE FROM group_members WHERE person_id = ?', connected);
  await db.runAsync('DELETE FROM people WHERE id = ?', connected);
  return true;
}
