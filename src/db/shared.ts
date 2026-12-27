// Which of my groups each person is in.
import type { SQLiteDatabase } from 'expo-sqlite';
import { TYPE } from '../lib/core/kind.ts';

export type SharedGroup = { person: string; id: string; name: string; type: string };
/** Known only for people whose phone is connected to mine: a name alone could be someone else. Where members do not see each other, only organizers get to know. */
export const getSharedGroups = (db: Pick<SQLiteDatabase, 'getAllAsync'>) =>
  db.getAllAsync<SharedGroup>(
    `SELECT p.id AS person, g.id, g.name, ${TYPE} AS type FROM people p JOIN members m ON m.user_id = p.remote_user JOIN groups g ON g.id = m.group_id
     WHERE m.status = 'active' AND g.state = 'active' AND g.kind != 'Connection' AND g.room_of IS NULL AND (g.broadcast = 0 OR g.role = 'organizer')
     ORDER BY g.name COLLATE NOCASE`,
  );

export type Invitable = { id: string; name: string; kind: string; type: string; state: 'local' | 'active'; there: 'active' | 'pending' | null };
/** Groups I may invite people to: only organizers can. `there` says when this person is known to be in it already, or waiting to be let in. */
export const getInvitable = (db: Pick<SQLiteDatabase, 'getAllAsync'>, person: string) =>
  db.getAllAsync<Invitable>(
    `SELECT g.id, g.name, g.kind, ${TYPE} AS type, g.state,
       (SELECT m.status FROM members m JOIN people p ON p.remote_user = m.user_id WHERE m.group_id = g.id AND p.id = ? AND m.status IN ('active', 'pending') LIMIT 1) AS there
     FROM groups g WHERE g.kind != 'Connection' AND g.room_of IS NULL AND (g.state = 'local' OR (g.state = 'active' AND g.role = 'organizer'))
     ORDER BY g.name COLLATE NOCASE`, person,
  );
