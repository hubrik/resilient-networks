// Which of my groups each person is in.
import type { SQLiteDatabase } from 'expo-sqlite';

export type SharedGroup = { person: string; id: string; name: string };
/** Known only for people whose phone is connected to mine: a name alone could be someone else. Where members do not see each other, only organizers get to know. */
export const getSharedGroups = (db: Pick<SQLiteDatabase, 'getAllAsync'>) =>
  db.getAllAsync<SharedGroup>(
    `SELECT p.id AS person, g.id, g.name FROM people p JOIN members m ON m.user_id = p.remote_user JOIN groups g ON g.id = m.group_id
     WHERE m.status = 'active' AND g.state = 'active' AND g.kind != 'Connection' AND g.room_of IS NULL AND (g.broadcast = 0 OR g.role = 'organizer')
     ORDER BY g.name COLLATE NOCASE`,
  );
