// Which of my groups each person is in.
import type { SQLiteDatabase } from 'expo-sqlite';
import { TYPE } from '../lib/core/kind.ts';

export type SharedGroup = { person: string; id: string; name: string; type: string };
/** Members of a group who may be shown to me, with that group. */
const SEEN = "m.status = 'active' AND g.state = 'active' AND g.kind != 'Connection' AND g.room_of IS NULL AND (g.broadcast = 0 OR g.role = 'organizer')";
/** The account of a person: from a connection, or else the member I said they are. */
const ACCOUNT = 'coalesce(p.remote_user, p.member_user)';
/** Known only for people whose phone is connected to mine, or whom I picked out myself: a name alone could be someone else. Where members do not see each other, only organizers get to know. */
export const getSharedGroups = (db: Pick<SQLiteDatabase, 'getAllAsync'>) =>
  db.getAllAsync<SharedGroup>(
    `SELECT p.id AS person, g.id, g.name, ${TYPE} AS type FROM people p JOIN members m ON m.user_id = ${ACCOUNT} JOIN groups g ON g.id = m.group_id
     WHERE ${SEEN}
     ORDER BY g.name COLLATE NOCASE`,
  );

export type Member = { user: string; name: string; /** The groups we are both in. */ groups: string };
/** Everyone in my groups who could be someone in My people: not me, not blocked, and not matched to a person already. */
export const getMembers = (db: Pick<SQLiteDatabase, 'getAllAsync'>, me: string) =>
  db.getAllAsync<Member>(
    `SELECT user, max(name) AS name, group_concat(title, ', ') AS groups FROM (
       SELECT m.user_id AS user, m.name, g.name AS title FROM members m JOIN groups g ON g.id = m.group_id
       WHERE ${SEEN} AND m.user_id != ? AND NOT EXISTS (SELECT 1 FROM people p WHERE ${ACCOUNT} = m.user_id)
         AND NOT EXISTS (SELECT 1 FROM peers r WHERE r.user_id = m.user_id AND r.blocked = 1)
       ORDER BY g.name COLLATE NOCASE)
     GROUP BY user HAVING max(name) != '' ORDER BY max(name) COLLATE NOCASE`, me,
  );

export type Said = { name: string; verified: number };
/** The member I said this person is, and whether we compared phones in person. Null once we share no group. */
export const getSaid = (db: Pick<SQLiteDatabase, 'getFirstAsync'>, person: string) =>
  db.getFirstAsync<Said>(
    `SELECT max(m.name) AS name, max(coalesce(r.verified, 0)) AS verified FROM people p JOIN members m ON m.user_id = p.member_user JOIN groups g ON g.id = m.group_id
       LEFT JOIN peers r ON r.user_id = m.user_id
     WHERE p.id = ? AND p.remote_user IS NULL AND ${SEEN} GROUP BY p.id`, person,
  );
/** Kept on this phone only. False if they are matched already: a connection says more than this does. */
export const setSaid = async (db: Pick<SQLiteDatabase, 'runAsync'>, person: string, user: string | null) =>
  !!(await db.runAsync('UPDATE people SET member_user = ? WHERE id = ? AND remote_user IS NULL', user, person)).changes;

export type Invitable = { id: string; name: string; kind: string; type: string; state: 'local' | 'active'; there: 'active' | 'pending' | null };
/** Groups I may invite people to: only organizers can. `there` says when this person is known to be in it already, or waiting to be let in. */
export const getInvitable = (db: Pick<SQLiteDatabase, 'getAllAsync'>, person: string) =>
  db.getAllAsync<Invitable>(
    `SELECT g.id, g.name, g.kind, ${TYPE} AS type, g.state,
       (SELECT m.status FROM members m JOIN people p ON ${ACCOUNT} = m.user_id WHERE m.group_id = g.id AND p.id = ? AND m.status IN ('active', 'pending') LIMIT 1) AS there
     FROM groups g WHERE g.kind != 'Connection' AND g.room_of IS NULL AND (g.state = 'local' OR (g.state = 'active' AND g.role = 'organizer'))
     ORDER BY g.name COLLATE NOCASE`, person,
  );
