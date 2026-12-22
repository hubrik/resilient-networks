// The yearly check for a group: what it covers there, and when it is due.
import type { SQLiteDatabase } from 'expo-sqlite';
import { getGroups, getWork, type Group } from '../db';
import type { SetupRows } from './core/setup.ts';
import { YEARLY, yearlyState } from './core/yearly.ts';

/** A group where members do not see each other has no shared supplies. */
export const yearlyFor = (g: Group, rows: SetupRows, now: number) => yearlyState(rows, YEARLY.filter((k) => k !== 'supplies' || !g.broadcast), g.created_at, now);

export async function getYearly(db: SQLiteDatabase) {
  const mine = (await getGroups(db)).filter((g) => g.state === 'active' && g.role === 'organizer' && g.kind !== 'Connection');
  return Promise.all(mine.map(async (g) => ({ group: g.id, name: g.name, at: yearlyFor(g, (await getWork(db, g.id)).rows, Date.now()).next })));
}
