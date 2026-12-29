// Whether an answer to a timed check-in has left this phone, so the app never says "Sent" too early.
import type { Db } from '../../db/schema.ts';

/** Whether every group that gets this person's check-ins has the timer as it was at `at`. */
export async function timerSent(db: Db, at: number): Promise<boolean> {
  const r = await db.getFirstAsync<{ n: number; sent: number }>(
    `SELECT count(*) AS n, coalesce(sum(coalesce(p.at, 0) >= ?), 0) AS sent FROM groups g LEFT JOIN published p ON p.group_id = g.id AND p.key = 'timer'
     WHERE g.share_status = 1 AND g.state IN ('joining', 'pending', 'active')`, at);
  return !!r && r.n > 0 && r.sent === r.n;
}
/** Whether every group has this check-in. One that was given up on as too old does not count. */
export const checkinSent = async (db: Db, id: number): Promise<boolean> =>
  !!(await db.getFirstAsync('SELECT id FROM outbox WHERE id = ? AND done = 1 AND sent_at IS NOT NULL', id));
